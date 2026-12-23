import { useState } from 'react';
import { Tabs, Table, Button, Modal, Form, InputNumber, Input, Select, App, Tag, Space, Card } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  deliverymanWalletPaymentsApi,
  subsidiaryWalletPaymentsApi,
  deliverymenApi,
  subsidiariesApi,
} from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface WalletPayment {
  id: number;
  amount: string;
  payment_method: number;
  payment_method_label?: string;
  reference?: string;
  notes?: string;
  deliveryman_name?: string;
  subsidiary_name?: string;
  created_at: string | number;
}

const PAYMENT_METHODS = [
  { value: 1, label: 'Efectivo' },
  { value: 2, label: 'Transferencia' },
  { value: 3, label: 'Otro' },
];

function PaymentsTab({ type }: { type: 'deliveryman' | 'subsidiary' }) {
  // Solo oculta las acciones: el servidor exige manage_wallet_payments.
  const canManage = useHasPermission('manage_wallet_payments');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();

  const api  = type === 'deliveryman' ? deliverymanWalletPaymentsApi : subsidiaryWalletPaymentsApi;
  const qKey = type === 'deliveryman' ? 'dm-wallet-payments' : 'sub-wallet-payments';

  const params = new URLSearchParams(window.location.search);
  const dmIdFilter = params.get('deliveryman_auth_id');

  const { data, isLoading } = useQuery({
    queryKey: [qKey, dmIdFilter],
    queryFn: () => api.list({
      'per-page': 100,
      ...(dmIdFilter ? { deliveryman_auth_id: dmIdFilter } : {}),
    }),
  });

  const { data: entitiesData } = useQuery({
    queryKey: [type === 'deliveryman' ? 'deliverymen-options' : 'subsidiaries-options'],
    queryFn: () =>
      type === 'deliveryman'
        ? deliverymenApi.list({ 'per-page': 500 })
        : subsidiariesApi.list({ 'per-page': 500 }),
  });

  const createMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) => api.create(values),
    onSuccess: () => {
      message.success('Pago registrado');
      qc.invalidateQueries({ queryKey: [qKey] });
      setCreateOpen(false);
      form.resetFields();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al registrar el pago'),
  });

  const list = (data?.data?.data?.items ?? []) as WalletPayment[];
  const entityItems = (entitiesData?.data?.data?.items ?? []) as Array<Record<string, unknown>>;

  const entityOptions = entityItems.map((e) => ({
    value: e.id as number,
    label: (e.full_name ?? e.name ?? e.email ?? `#${e.id}`) as string,
  }));

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: type === 'deliveryman' ? 'Repartidor' : 'Tienda',
      key: 'entity',
      ellipsis: true,
      render: (_: unknown, r: WalletPayment) => r.deliveryman_name ?? r.subsidiary_name ?? '—',
    },
    {
      title: 'Monto',
      dataIndex: 'amount',
      key: 'amount',
      render: (v: string) => <Tag color="green">${Number(v).toFixed(2)}</Tag>,
    },
    {
      title: 'Método',
      dataIndex: 'payment_method_label',
      key: 'method',
      render: (v: string, r: WalletPayment) =>
        v ?? PAYMENT_METHODS.find((m) => m.value === r.payment_method)?.label ?? '—',
    },
    { title: 'Referencia', dataIndex: 'reference', key: 'reference', ellipsis: true },
    { title: 'Notas', dataIndex: 'notes', key: 'notes', ellipsis: true },
    { title: 'Fecha', dataIndex: 'created_at', key: 'created_at', width: 160 },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => {
            const dmId = new URLSearchParams(window.location.search).get('deliveryman_auth_id');
            const fieldName = type === 'deliveryman' ? 'deliveryman_auth_id' : 'subsidiary_id';
            if (dmId && type === 'deliveryman') {
              form.setFieldValue(fieldName, Number(dmId));
            }
            setCreateOpen(true);
          }}>
            Registrar pago
          </Button>
        )}
      </Space>

      <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={list}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 20, showTotal: (t) => `${t} pagos` }}
        />
      </Card>

      <Modal
        title={type === 'deliveryman' ? 'Registrar pago de wallet (repartidor)' : 'Registrar pago de wallet (tienda)'}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item
            label={type === 'deliveryman' ? 'Repartidor' : 'Tienda'}
            name={type === 'deliveryman' ? 'deliveryman_auth_id' : 'subsidiary_id'}
            rules={[{ required: true }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={entityOptions}
              placeholder="Seleccionar..."
            />
          </Form.Item>
          <Form.Item label="Monto" name="amount" rules={[{ required: true }]}>
            <InputNumber min={0.01} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Método de pago" name="payment_method" rules={[{ required: true }]}>
            <Select options={PAYMENT_METHODS} />
          </Form.Item>
          <Form.Item label="Referencia" name="reference">
            <Input />
          </Form.Item>
          <Form.Item label="Notas" name="notes">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={createMutation.isPending} block>
            Registrar
          </Button>
        </Form>
      </Modal>
    </>
  );
}

export default function WalletPaymentsPage() {
  const items = [
    { key: 'deliverymen',  label: 'Repartidores', children: <PaymentsTab type="deliveryman" /> },
    { key: 'subsidiaries', label: 'Tiendas',      children: <PaymentsTab type="subsidiary" /> },
  ];

  return <Tabs items={items} />;
}
