import { useState } from 'react';
import {
  Tabs, Table, Select, App, Tag, Space, Card, Button, Popconfirm,
} from 'antd';
import { CheckOutlined, DollarOutlined, StopOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deliverymanPayoutsApi, deliverymanEarningsApi } from '@/api/deliverymanFinance';
import { deliverymenApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

const PAYOUT_STATUS: Record<string, { label: string; color: string }> = {
  pending:    { label: 'Pendiente',   color: 'default' },
  processing: { label: 'Procesando', color: 'blue'    },
  completed:  { label: 'Completado', color: 'green'   },
  failed:     { label: 'Fallido',    color: 'red'     },
  cancelled:  { label: 'Cancelado',  color: 'default' },
};

const EARNING_STATUS: Record<string, { label: string; color: string }> = {
  pending:   { label: 'Pendiente',  color: 'default' },
  confirmed: { label: 'Confirmado', color: 'blue'    },
  paid:      { label: 'Pagado',     color: 'green'   },
  cancelled: { label: 'Cancelado',  color: 'red'     },
};

const EARNING_TYPE: Record<string, string> = {
  delivery_fee: 'Tarifa de envío',
  tip: 'Propina',
  bonus: 'Bono',
  incentive: 'Incentivo',
  adjustment: 'Ajuste',
  penalty: 'Penalización',
};

interface Payout {
  id: number;
  payout_reference: string;
  deliveryman_name?: string;
  period_start: string;
  period_end: string;
  gross_amount: string;
  commission_amount?: string;
  net_amount: string;
  payout_method: string;
  status: string;
}

interface Earning {
  id: number;
  deliveryman_name?: string;
  earning_type: string;
  description: string;
  gross_amount: string;
  commission_amount?: string;
  net_amount: string;
  status: string;
  earning_date: string;
}

function useDeliverymanOptions() {
  const { data } = useQuery({
    queryKey: ['deliverymen-options'],
    queryFn: () => deliverymenApi.list({ 'per-page': 500 }),
  });
  const items = (data?.data?.data?.items ?? []) as Array<{ id: number; full_name?: string }>;
  return items.map((d) => ({ value: d.id, label: d.full_name ?? `#${d.id}` }));
}

function PayoutsTab() {
  // Solo oculta las acciones: el servidor exige manage_wallet_payments.
  const canManage = useHasPermission('manage_wallet_payments');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [dmFilter, setDmFilter] = useState<number>();
  const [statusFilter, setStatusFilter] = useState<string>();
  const dmOptions = useDeliverymanOptions();

  const { data, isLoading } = useQuery({
    queryKey: ['deliveryman-payouts', dmFilter, statusFilter],
    queryFn: () => deliverymanPayoutsApi.list({
      'per-page': 50,
      ...(dmFilter ? { deliveryman_auth_id: dmFilter } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['deliveryman-payouts'] });
  const onError = (err: { response?: { data?: { message?: string } } }) =>
    message.error(err?.response?.data?.message ?? 'Error en la operación');

  const approveMutation = useMutation({
    mutationFn: (id: number) => deliverymanPayoutsApi.approve(id),
    onSuccess: () => { message.success('Payout aprobado'); invalidate(); },
    onError,
  });
  const completeMutation = useMutation({
    mutationFn: (id: number) => deliverymanPayoutsApi.complete(id),
    onSuccess: () => { message.success('Payout completado'); invalidate(); },
    onError,
  });
  const cancelMutation = useMutation({
    mutationFn: (id: number) => deliverymanPayoutsApi.cancel(id),
    onSuccess: () => { message.success('Payout cancelado'); invalidate(); },
    onError,
  });

  const generateAllMutation = useMutation({
    mutationFn: () => deliverymanPayoutsApi.generateAll(),
    onSuccess: (res) => {
      const d = (res?.data?.data ?? {}) as { generated?: number; skipped?: number };
      message.success(`Liquidaciones generadas: ${d.generated ?? 0} (omitidas: ${d.skipped ?? 0})`);
      invalidate();
    },
    onError,
  });

  const generateOneMutation = useMutation({
    mutationFn: (id: number) => deliverymanPayoutsApi.generate({ deliveryman_auth_id: id }),
    onSuccess: () => { message.success('Liquidación generada'); invalidate(); },
    onError,
  });

  const list = (data?.data?.data?.items ?? []) as Payout[];

  const columns = [
    { title: 'Referencia', dataIndex: 'payout_reference', key: 'ref', width: 140 },
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'dm', render: (v?: string) => v ?? '—' },
    {
      title: 'Período',
      key: 'period',
      render: (_: unknown, r: Payout) => `${r.period_start} — ${r.period_end}`,
    },
    { title: 'Bruto', dataIndex: 'gross_amount', key: 'gross', render: (v: string) => `$${Number(v).toFixed(2)}` },
    { title: 'Neto', dataIndex: 'net_amount', key: 'net', render: (v: string) => `$${Number(v).toFixed(2)}` },
    { title: 'Método', dataIndex: 'payout_method', key: 'method' },
    {
      title: 'Estado',
      dataIndex: 'status',
      key: 'status',
      render: (v: string) => <Tag color={PAYOUT_STATUS[v]?.color ?? 'default'}>{PAYOUT_STATUS[v]?.label ?? v}</Tag>,
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: Payout) => (
        <Space>
          {r.status === 'pending' && (
            <Popconfirm title="¿Aprobar este payout?" onConfirm={() => approveMutation.mutate(r.id)}>
              <Button size="small" icon={<CheckOutlined />}>Aprobar</Button>
            </Popconfirm>
          )}
          {r.status === 'processing' && (
            <Popconfirm title="¿Marcar como completado?" onConfirm={() => completeMutation.mutate(r.id)}>
              <Button size="small" type="primary" icon={<DollarOutlined />}>Completar</Button>
            </Popconfirm>
          )}
          {['pending', 'processing'].includes(r.status) && (
            <Popconfirm title="¿Cancelar este payout?" onConfirm={() => cancelMutation.mutate(r.id)}>
              <Button size="small" danger icon={<StopOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }} wrap>
        <Select
          placeholder="Repartidor"
          allowClear
          showSearch
          optionFilterProp="label"
          style={{ width: 220 }}
          options={dmOptions}
          value={dmFilter}
          onChange={setDmFilter}
        />
        <Select
          placeholder="Estado"
          allowClear
          style={{ width: 160 }}
          options={Object.entries(PAYOUT_STATUS).map(([value, d]) => ({ value, label: d.label }))}
          value={statusFilter}
          onChange={setStatusFilter}
        />
        {canManage && (
          <>
            <Popconfirm
              title="¿Generar liquidaciones para todos los repartidores con saldo pendiente (últimos 7 días)?"
              onConfirm={() => generateAllMutation.mutate()}
            >
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                loading={generateAllMutation.isPending}
              >
                Generar liquidaciones
              </Button>
            </Popconfirm>
            {dmFilter && (
              <Popconfirm
                title="¿Generar liquidación para el repartidor seleccionado?"
                onConfirm={() => generateOneMutation.mutate(dmFilter)}
              >
                <Button
                  icon={<ThunderboltOutlined />}
                  loading={generateOneMutation.isPending}
                >
                  Generar para seleccionado
                </Button>
              </Popconfirm>
            )}
          </>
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} payouts` }}
        />
      </Card>
    </>
  );
}

function EarningsTab() {
  const [dmFilter, setDmFilter] = useState<number>();
  const [statusFilter, setStatusFilter] = useState<string>();
  const dmOptions = useDeliverymanOptions();

  const { data, isLoading } = useQuery({
    queryKey: ['deliveryman-earnings', dmFilter, statusFilter],
    queryFn: () => deliverymanEarningsApi.list({
      'per-page': 50,
      ...(dmFilter ? { deliveryman_auth_id: dmFilter } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    }),
  });

  const list = (data?.data?.data?.items ?? []) as Earning[];

  const columns = [
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'dm', render: (v?: string) => v ?? '—' },
    {
      title: 'Tipo',
      dataIndex: 'earning_type',
      key: 'type',
      render: (v: string) => EARNING_TYPE[v] ?? v,
    },
    { title: 'Descripción', dataIndex: 'description', key: 'description', ellipsis: true },
    { title: 'Bruto', dataIndex: 'gross_amount', key: 'gross', render: (v: string) => `$${Number(v).toFixed(2)}` },
    { title: 'Neto', dataIndex: 'net_amount', key: 'net', render: (v: string) => `$${Number(v).toFixed(2)}` },
    {
      title: 'Estado',
      dataIndex: 'status',
      key: 'status',
      render: (v: string) => <Tag color={EARNING_STATUS[v]?.color ?? 'default'}>{EARNING_STATUS[v]?.label ?? v}</Tag>,
    },
    { title: 'Fecha', dataIndex: 'earning_date', key: 'earning_date', width: 110 },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }} wrap>
        <Select
          placeholder="Repartidor"
          allowClear
          showSearch
          optionFilterProp="label"
          style={{ width: 220 }}
          options={dmOptions}
          value={dmFilter}
          onChange={setDmFilter}
        />
        <Select
          placeholder="Estado"
          allowClear
          style={{ width: 160 }}
          options={Object.entries(EARNING_STATUS).map(([value, d]) => ({ value, label: d.label }))}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </Space>

      <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={list}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 20, showTotal: (t) => `${t} registros` }}
        />
      </Card>
    </>
  );
}

export default function DeliverymanFinancePage() {
  const items = [
    { key: 'payouts',  label: 'Payouts',   children: <PayoutsTab /> },
    { key: 'earnings', label: 'Ganancias', children: <EarningsTab /> },
  ];

  return <Tabs items={items} />;
}
