import { Table, Button, App, Popconfirm, Card, Alert } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useHasPermission } from '@/hooks/usePermission';
import dayjs from 'dayjs';
import { heldIdsApi, HeldId, money, errorMessage } from '@/api/storeDebts';

export default function HeldIdsPage() {
  // Solo oculta las acciones: el servidor exige manage_settings.
  const canManage = useHasPermission('manage_settings');
  const { message } = App.useApp();
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['held-ids'],
    queryFn: () => heldIdsApi.list(),
  });

  const returnMutation = useMutation({
    mutationFn: (id: number) => heldIdsApi.returnId(id),
    onSuccess: () => {
      message.success('Credencial marcada como devuelta');
      qc.invalidateQueries({ queryKey: ['held-ids'] });
    },
    onError: (err) => message.error(errorMessage(err)),
  });

  const list = data?.data?.data ?? [];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    { title: 'Pedido', dataIndex: 'buy_order_id', key: 'order', width: 90 },
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'deliveryman', ellipsis: true },
    { title: 'Tienda', dataIndex: 'subsidiary_name', key: 'subsidiary', ellipsis: true },
    { title: 'Adeudo total', dataIndex: 'total_due', key: 'total_due', render: money },
    { title: 'Pendiente', dataIndex: 'remaining', key: 'remaining', render: money },
    {
      title: 'Retenida desde',
      dataIndex: 'id_held_at',
      key: 'held_at',
      render: (v: number) => (v ? dayjs.unix(v).format('DD/MM/YYYY HH:mm') : '—'),
    },
    {
      title: 'Días retenida',
      key: 'days',
      width: 110,
      render: (_: unknown, r: HeldId) => (r.id_held_at ? dayjs().diff(dayjs.unix(r.id_held_at), 'day') : '—'),
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: HeldId) => (
        <Popconfirm
          title="¿Marcar la credencial como devuelta al repartidor?"
          onConfirm={() => returnMutation.mutate(r.id)}
        >
          <Button size="small" type="primary" loading={returnMutation.isPending && returnMutation.variables === r.id}>
            Devolver
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      {error && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={errorMessage(error)} />}
      <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={list}
          columns={canManage ? columns : columns.filter((c) => c.key !== 'actions')}
          rowKey="id"
          loading={isLoading}
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 20, showTotal: (t) => `${t} credenciales` }}
        />
      </Card>
    </>
  );
}
