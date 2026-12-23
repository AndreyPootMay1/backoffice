import { useState } from 'react';
import {
  Table, Button, Modal, Form, Input, App, Space, Popconfirm, Card, Tag,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { currenciesApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface Currency {
  id: number;
  code: string;
  descr: string;
  name: string;
  plural: string;
  acronym: string;
  active: number;
}

export default function CurrenciesPage() {
  // Solo oculta las acciones: el servidor exige manage_catalogs.
  const canManage = useHasPermission('manage_catalogs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Currency | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => currenciesApi.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      editing ? currenciesApi.update(editing.id, values) : currenciesApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Moneda actualizada' : 'Moneda creada');
      qc.invalidateQueries({ queryKey: ['currencies'] });
      qc.invalidateQueries({ queryKey: ['currencies-options'] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar la moneda'),
  });

  const toggleMutation = useMutation({
    mutationFn: (r: Currency) =>
      r.active ? currenciesApi.inactivate(r.id) : currenciesApi.reactivate(r.id),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['currencies'] });
    },
    onError: () => message.error('Error al cambiar el estado'),
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (r: Currency) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); form.resetFields(); };

  const list = (data?.data?.data?.items ?? data?.data?.data ?? []) as Currency[];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: 'Código', dataIndex: 'code', key: 'code', width: 90 },
    { title: 'Nombre', dataIndex: 'name', key: 'name' },
    { title: 'Plural', dataIndex: 'plural', key: 'plural', responsive: ['md'] as ('md')[] },
    { title: 'Descripción', dataIndex: 'descr', key: 'descr', responsive: ['lg'] as ('lg')[] },
    { title: 'Símbolo', dataIndex: 'acronym', key: 'acronym', width: 90 },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      width: 90,
      render: (v: number) => (v ? <Tag color="green">Activa</Tag> : <Tag color="red">Inactiva</Tag>),
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: Currency) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm
            title={r.active ? '¿Inactivar esta moneda?' : '¿Reactivar esta moneda?'}
            onConfirm={() => toggleMutation.mutate(r)}
          >
            <Button size="small">{r.active ? 'Inactivar' : 'Reactivar'}</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Nueva moneda
          </Button>
        )}
      </Space>

      <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={list}
          columns={canManage ? columns : columns.filter((c) => c.key !== 'actions')}
          rowKey="id"
          loading={isLoading}
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 20, showTotal: (t) => `${t} monedas` }}
        />
      </Card>

      <Modal
        title={editing ? 'Editar moneda' : 'Nueva moneda'}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item label="Código (ISO, ej. MXN)" name="code" rules={[{ required: true, max: 3 }]}>
            <Input maxLength={3} style={{ textTransform: 'uppercase' }} />
          </Form.Item>
          <Form.Item label="Nombre" name="name" rules={[{ required: true, max: 50 }]}>
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item label="Nombre plural" name="plural" rules={[{ required: true, max: 50 }]}>
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item label="Descripción" name="descr" rules={[{ required: true, max: 50 }]}>
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item label="Símbolo" name="acronym" rules={[{ required: true, max: 8 }]}>
            <Input maxLength={8} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
