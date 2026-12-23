import { Table, Button, App, Tag, Space, Popconfirm, Select, Card } from 'antd';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deliverymanCashPaymentsApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface CashPayment {
  id: number;
  buy_order_id?: number;
  deliveryman_name?: string;
  subsidiary_name?: string;
  amount: string;
  status: number;
  status_name?: string;
  created_at: number | string;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 1, label: 'Pendiente' },
  { value: 2, label: 'Confirmado' },
  { value: 3, label: 'Cancelado' },
];

const STATUS_COLORS: Record<number, string> = { 1: 'orange', 2: 'green', 3: 'red' };

export default function CashPaymentsPage() {
  // Solo oculta las acciones: el servidor exige manage_cash_payments.
  const canManage = useHasPermission('manage_cash_payments');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string | number>('');

  const { data, isLoading } = useQuery({
    queryKey: ['dm-cash-payments', statusFilter],
    queryFn: () =>
      deliverymanCashPaymentsApi.list({
        'per-page': 100,
        ...(statusFilter !== '' ? { status: statusFilter } : {}),
      }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['dm-cash-payments'] });
  const onError = (err: { response?: { data?: { message?: string } } }) =>
    message.error(err?.response?.data?.message ?? 'Error en la operación');

  const confirmMutation = useMutation({
    mutationFn: (id: number) => deliverymanCashPaymentsApi.confirm(id),
    onSuccess: () => {
      message.success('Pago confirmado y agregado a la billetera');
      invalidate();
    },
    onError,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => deliverymanCashPaymentsApi.cancel(id),
    onSuccess: () => {
      message.success('Pago cancelado');
      invalidate();
    },
    onError,
  });

  const list = (data?.data?.data?.items ?? []) as CashPayment[];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    { title: 'Pedido', dataIndex: 'buy_order_id', key: 'order', width: 90 },
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'deliveryman', ellipsis: true },
    { title: 'Tienda', dataIndex: 'subsidiary_name', key: 'subsidiary', ellipsis: true },
    {
      title: 'Monto',
      dataIndex: 'amount',
      key: 'amount',
      render: (v: string) => `$${Number(v).toFixed(2)}`,
    },
    {
      title: 'Estado',
      key: 'status',
      width: 110,
      render: (_: unknown, r: CashPayment) => (
        <Tag color={STATUS_COLORS[r.status] ?? 'default'}>{r.status_name ?? r.status}</Tag>
      ),
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: CashPayment) =>
        r.status === 1 ? (
          <Space>
            <Popconfirm
              title="¿Confirmar este pago y abonarlo a la billetera?"
              onConfirm={() => confirmMutation.mutate(r.id)}
            >
              <Button size="small" type="primary">
                Confirmar
              </Button>
            </Popconfirm>
            <Popconfirm title="¿Cancelar este pago?" onConfirm={() => cancelMutation.mutate(r.id)}>
              <Button size="small" danger>
                Cancelar
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <span>Estado:</span>
        <Select
          style={{ width: 160 }}
          value={statusFilter}
          options={STATUS_OPTIONS}
          onChange={setStatusFilter}
        />
      </Space>

      <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={list}
          columns={canManage ? columns : columns.filter((c) => c.key !== 'actions')}
          rowKey="id"
          loading={isLoading}
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 20, showTotal: (t) => `${t} pagos` }}
        />
      </Card>
    </>
  );
}
