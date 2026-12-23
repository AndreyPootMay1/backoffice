import { useState } from 'react';
import {
  Table, Button, Modal, Form, Input, InputNumber, Select, App, Space, Popconfirm, Card, Tag,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taxesFeesApi } from '@/api/resources';
import {
  TAX_TYPE, TAX_DEPARTMENT, TAX_CONTRIBUTION_TYPE, TAX_CLASSIFICATION, TAX_APPLIED_ON,
} from '@/constants/enums';
import { useHasPermission } from '@/hooks/usePermission';

interface TaxFee {
  id: number;
  short_name: string;
  department: number;
  account_code: string;
  contribution_type: number;
  classification: number;
  type: number;
  value: string;
  applied_on: number;
  active: number;
}

const enumOptions = (map: Record<number, string>) =>
  Object.entries(map).map(([value, label]) => ({ value: Number(value), label }));

export default function TaxesFeesPage() {
  // Solo oculta las acciones: el servidor exige manage_catalogs.
  const canManage = useHasPermission('manage_catalogs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaxFee | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['taxes-fees'],
    queryFn: () => taxesFeesApi.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      editing ? taxesFeesApi.update(editing.id, values) : taxesFeesApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Impuesto/tarifa actualizado' : 'Impuesto/tarifa creado');
      qc.invalidateQueries({ queryKey: ['taxes-fees'] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar'),
  });

  const toggleMutation = useMutation({
    mutationFn: (r: TaxFee) => taxesFeesApi.update(r.id, { active: r.active ? 0 : 1 }),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['taxes-fees'] });
    },
    onError: () => message.error('Error al cambiar el estado'),
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (r: TaxFee) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); form.resetFields(); };

  const list = (data?.data?.data?.items ?? data?.data?.data ?? []) as TaxFee[];
  const typeValue = Form.useWatch('type', form);

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: 'Código', dataIndex: 'short_name', key: 'short_name', width: 90 },
    {
      title: 'Departamento',
      dataIndex: 'department',
      key: 'department',
      render: (v: number) => TAX_DEPARTMENT[v] ?? '—',
    },
    {
      title: 'Contribución',
      dataIndex: 'contribution_type',
      key: 'contribution_type',
      render: (v: number) => TAX_CONTRIBUTION_TYPE[v] ?? '—',
      responsive: ['md'] as ('md')[],
    },
    {
      title: 'Clasificación',
      dataIndex: 'classification',
      key: 'classification',
      render: (v: number) => TAX_CLASSIFICATION[v] ?? '—',
      responsive: ['lg'] as ('lg')[],
    },
    {
      title: 'Tipo',
      dataIndex: 'type',
      key: 'type',
      render: (v: number) => TAX_TYPE[v] ?? '—',
    },
    {
      title: 'Valor',
      key: 'value',
      render: (_: unknown, r: TaxFee) =>
        r.type === 1 ? `${(Number(r.value) * 100).toFixed(2)}%` : `$${Number(r.value).toFixed(2)}`,
    },
    {
      title: 'Aplicado en',
      dataIndex: 'applied_on',
      key: 'applied_on',
      render: (v: number) => TAX_APPLIED_ON[v] ?? '—',
      responsive: ['lg'] as ('lg')[],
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
      render: (_: unknown, r: TaxFee) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm
            title={r.active ? '¿Inactivar?' : '¿Reactivar?'}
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
            Nuevo impuesto/tarifa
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} registros` }}
        />
      </Card>

      <Modal
        title={editing ? 'Editar impuesto/tarifa' : 'Nuevo impuesto/tarifa'}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnHidden
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item label="Código corto (clave CFDI)" name="short_name" rules={[{ required: true, max: 10 }]}>
            <Input maxLength={10} />
          </Form.Item>
          <Form.Item label="Código de cuenta" name="account_code" rules={[{ required: true, max: 13 }]}>
            <Input maxLength={13} />
          </Form.Item>
          <Form.Item label="Departamento" name="department" rules={[{ required: true }]}>
            <Select options={enumOptions(TAX_DEPARTMENT)} />
          </Form.Item>
          <Form.Item label="Tipo de contribución" name="contribution_type" rules={[{ required: true }]}>
            <Select options={enumOptions(TAX_CONTRIBUTION_TYPE)} />
          </Form.Item>
          <Form.Item label="Clasificación" name="classification" rules={[{ required: true }]}>
            <Select options={enumOptions(TAX_CLASSIFICATION)} />
          </Form.Item>
          <Form.Item label="Tipo (tasa/cuota/exento)" name="type" rules={[{ required: true }]}>
            <Select options={enumOptions(TAX_TYPE)} />
          </Form.Item>
          <Form.Item
            label={typeValue === 1 ? 'Valor (tasa, ej. 0.16 = 16%)' : 'Valor (monto fijo)'}
            name="value"
            rules={[{ required: true }]}
          >
            <InputNumber min={0} step={typeValue === 1 ? 0.01 : 1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Aplicado en" name="applied_on" rules={[{ required: true }]}>
            <Select options={enumOptions(TAX_APPLIED_ON)} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
