import { Table, Button, App, Tag, Space, Popconfirm, Select, Card, Alert } from 'antd';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useHasPermission } from '@/hooks/usePermission';
import dayjs from 'dayjs';
import { cancellationChargesApi, CancellationCharge, money, errorMessage } from '@/api/storeDebts';

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'charged', label: 'Cobrado' },
  { value: 'waived', label: 'Condonado' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'late_cancellation', label: 'Cancelación tardía' },
  { value: 'customer_absent', label: 'Cliente ausente' },
];

const STATUS_COLORS: Record<string, string> = { pending: 'orange', charged: 'green', waived: 'default' };

export default function CancellationChargesPage() {
  // Solo oculta las acciones: el servidor exige manage_settings.
  const canManage = useHasPermission('manage_settings');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const { data, isLoading, error } = useQuery({
    queryKey: ['cancellation-charges', status, type, page, pageSize],
    queryFn: () =>
      cancellationChargesApi.list({
        page,
        'per-page': pageSize,
        ...(status ? { status } : {}),
        ...(type ? { type } : {}),
      }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['cancellation-charges'] });
  const onError = (err: unknown) => {
    message.error(errorMessage(err));
    invalidate();
  };

  const waiveMutation = useMutation({
    mutationFn: (id: number) => cancellationChargesApi.waive(id),
    onSuccess: () => {
      message.success('Cargo condonado');
      invalidate();
    },
    onError,
  });

  const chargedMutation = useMutation({
    mutationFn: (id: number) => cancellationChargesApi.markCharged(id),
    onSuccess: () => {
      message.success('Cargo marcado como cobrado');
      invalidate();
    },
    onError,
  });

  const payload = data?.data?.data;
  const list = payload?.items ?? [];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Pedido',
      key: 'order',
      render: (_: unknown, r: CancellationCharge) => r.buy_order_folio ?? r.buy_order_id,
    },
    { title: 'Cliente', dataIndex: 'customer_auth_id', key: 'customer', width: 90 },
    {
      title: 'Tipo',
      key: 'type',
      render: (_: unknown, r: CancellationCharge) => r.type_label ?? r.type,
    },
    { title: 'Monto', dataIndex: 'amount', key: 'amount', render: money },
    { title: 'Demanda', dataIndex: 'demand_level_code', key: 'demand', render: (v?: string | null) => v ?? '—' },
    {
      title: 'Estado',
      key: 'status',
      render: (_: unknown, r: CancellationCharge) => (
        <Tag color={STATUS_COLORS[r.status] ?? 'default'}>{r.status_label ?? r.status}</Tag>
      ),
    },
    { title: 'Motivo', dataIndex: 'reason', key: 'reason', ellipsis: true, render: (v?: string | null) => v ?? '—' },
    {
      title: 'Fecha',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (v: number) => (v ? dayjs.unix(v).format('DD/MM/YYYY HH:mm') : '—'),
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: CancellationCharge) =>
        r.status === 'pending' ? (
          <Space>
            <Popconfirm
              title="¿Marcar este cargo como cobrado manualmente?"
              onConfirm={() => chargedMutation.mutate(r.id)}
            >
              <Button size="small" type="primary">
                Marcar cobrado
              </Button>
            </Popconfirm>
            <Popconfirm title="¿Condonar este cargo?" onConfirm={() => waiveMutation.mutate(r.id)}>
              <Button size="small" danger>
                Condonar
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  return (
    <>
      {error && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={errorMessage(error)} />}
      <Space style={{ marginBottom: 12 }} wrap>
        <span>Estado:</span>
        <Select
          style={{ width: 160 }}
          value={status}
          options={STATUS_OPTIONS}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
        <span>Tipo:</span>
        <Select
          style={{ width: 200 }}
          value={type}
          options={TYPE_OPTIONS}
          onChange={(v) => {
            setType(v);
            setPage(1);
          }}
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
          pagination={{
            current: page,
            pageSize,
            total: payload?.pagination?.totalCount ?? 0,
            showTotal: (t) => `${t} cargos`,
            onChange: (p, s) => {
              setPage(p);
              setPageSize(s);
            },
          }}
        />
      </Card>
    </>
  );
}
