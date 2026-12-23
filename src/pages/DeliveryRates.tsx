import { useState } from 'react';
import {
  Table, Button, Modal, Form, InputNumber, Switch, App, Space, Popconfirm, Card, Tag,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deliveryRatesApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface DeliveryRate {
  id: number;
  min_distance: string;
  max_distance: string | null;
  base_price: string;
  extra_km_price: string | null;
  active: number;
}

export default function DeliveryRatesPage() {
  // Solo oculta las acciones: el servidor exige manage_catalogs.
  const canManage = useHasPermission('manage_catalogs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DeliveryRate | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['delivery-rates'],
    queryFn: () => deliveryRatesApi.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      editing ? deliveryRatesApi.update(editing.id, values) : deliveryRatesApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Tarifa actualizada' : 'Tarifa creada');
      qc.invalidateQueries({ queryKey: ['delivery-rates'] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar la tarifa'),
  });

  const toggleMutation = useMutation({
    mutationFn: (r: DeliveryRate) => deliveryRatesApi.update(r.id, { active: r.active ? 0 : 1 }),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['delivery-rates'] });
    },
    onError: () => message.error('Error al cambiar el estado'),
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (r: DeliveryRate) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); form.resetFields(); };

  const list = (data?.data?.data?.items ?? data?.data?.data ?? []) as DeliveryRate[];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Rango',
      key: 'range',
      render: (_: unknown, r: DeliveryRate) =>
        `${Number(r.min_distance).toFixed(2)} — ${r.max_distance ? Number(r.max_distance).toFixed(2) + ' km' : 'sin límite'}`,
    },
    {
      title: 'Precio base',
      dataIndex: 'base_price',
      key: 'base_price',
      render: (v: string) => `$${Number(v).toFixed(2)}`,
    },
    {
      title: 'Precio p/km extra',
      dataIndex: 'extra_km_price',
      key: 'extra_km_price',
      render: (v: string | null) => (v ? `$${Number(v).toFixed(2)}` : '—'),
    },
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
      render: (_: unknown, r: DeliveryRate) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm
            title={r.active ? '¿Inactivar esta tarifa?' : '¿Reactivar esta tarifa?'}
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
            Nueva tarifa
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} tarifas` }}
        />
      </Card>

      <Modal
        title={editing ? 'Editar tarifa' : 'Nueva tarifa'}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item label="Distancia mínima (KM)" name="min_distance" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Distancia máxima (KM) — vacío = sin límite" name="max_distance">
            <InputNumber min={0} step={0.1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Precio base" name="base_price" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.5} style={{ width: '100%' }} prefix="$" />
          </Form.Item>
          <Form.Item label="Precio por KM extra (tramo sin límite)" name="extra_km_price">
            <InputNumber min={0} step={0.5} style={{ width: '100%' }} prefix="$" />
          </Form.Item>
          {editing && (
            <Form.Item
              label="Activa"
              name="active"
              getValueFromEvent={(checked: boolean) => (checked ? 1 : 0)}
              getValueProps={(v: number) => ({ checked: !!v })}
            >
              <Switch />
            </Form.Item>
          )}
          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
