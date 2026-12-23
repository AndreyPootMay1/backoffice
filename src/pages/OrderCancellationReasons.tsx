import { useState } from 'react';
import {
  Table, Button, Modal, Form, Input, Select, App, Space, Popconfirm, Card, Tag,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { orderCancellationReasonsApi } from '@/api/deliveryOperations';
import { useHasPermission } from '@/hooks/usePermission';

interface Reason {
  id: number;
  code: string;
  description: string;
  user_type: string;
  active: number;
}

// Valores reales tomados de app/views/admin/order-cancellation-reasons/_form.php
// (dropdown hardcodeado del admin viejo) — no hay un enum helper en el modelo.
const USER_TYPE_OPTIONS = [
  { value: 'client', label: 'Cliente' },
  { value: 'driver', label: 'Repartidor' },
  { value: 'merchant', label: 'Comercio' },
];

export default function OrderCancellationReasonsPage() {
  // Solo oculta las acciones: el servidor exige manage_catalogs.
  const canManage = useHasPermission('manage_catalogs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reason | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['order-cancellation-reasons'],
    queryFn: () => orderCancellationReasonsApi.list({ 'per-page': 100 }),
  });

  const saveMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      editing ? orderCancellationReasonsApi.update(editing.id, values) : orderCancellationReasonsApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Motivo actualizado' : 'Motivo creado');
      qc.invalidateQueries({ queryKey: ['order-cancellation-reasons'] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar el motivo'),
  });

  const toggleMutation = useMutation({
    mutationFn: (r: Reason) => orderCancellationReasonsApi.update(r.id, { active: r.active ? 0 : 1 }),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['order-cancellation-reasons'] });
    },
    onError: () => message.error('Error al cambiar el estado'),
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (r: Reason) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); form.resetFields(); };

  const list = (data?.data?.data?.items ?? []) as Reason[];

  const columns = [
    { title: 'Código', dataIndex: 'code', key: 'code', width: 120 },
    { title: 'Descripción', dataIndex: 'description', key: 'description' },
    {
      title: 'Tipo de usuario',
      dataIndex: 'user_type',
      key: 'user_type',
      render: (v: string) => USER_TYPE_OPTIONS.find((o) => o.value === v)?.label ?? v,
    },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      width: 90,
      render: (v: number) => (v ? <Tag color="green">Activo</Tag> : <Tag color="red">Inactivo</Tag>),
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: Reason) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm
            title={r.active ? '¿Inactivar este motivo?' : '¿Reactivar este motivo?'}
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
            Nuevo motivo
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} motivos` }}
        />
      </Card>

      <Modal
        title={editing ? 'Editar motivo' : 'Nuevo motivo'}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item label="Código" name="code" rules={[{ required: true, max: 20 }]}>
            <Input maxLength={20} />
          </Form.Item>
          <Form.Item label="Descripción" name="description" rules={[{ required: true, max: 255 }]}>
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
          <Form.Item label="Tipo de usuario" name="user_type" rules={[{ required: true }]}>
            <Select options={USER_TYPE_OPTIONS} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
