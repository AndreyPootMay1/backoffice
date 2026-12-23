import { Table, Card, Alert, Statistic, Row, Col, Tag } from 'antd';
import { useQuery } from '@tanstack/react-query';
import {
  storeBalancesApi, OwedByDeliveryman, OwedToDeliveryman, money, errorMessage,
} from '@/api/storeDebts';

export default function StoreBalancesPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['store-balances'],
    queryFn: () => storeBalancesApi.get(),
  });

  const d = data?.data?.data;

  const byDeliverymen = [
    { title: 'Pedido', dataIndex: 'buy_order_id', key: 'order', width: 90 },
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'deliveryman', ellipsis: true },
    { title: 'Tienda', dataIndex: 'subsidiary_name', key: 'subsidiary', ellipsis: true },
    { title: 'Adeudo total', dataIndex: 'total_due', key: 'total_due', render: money },
    { title: 'Pendiente', dataIndex: 'remaining', key: 'remaining', render: money },
    {
      title: 'Credencial',
      dataIndex: 'id_held',
      key: 'id_held',
      render: (v: boolean | number) => (v ? <Tag color="orange">Retenida</Tag> : <Tag>No</Tag>),
    },
  ];

  const toDeliverymen = [
    { title: 'Pedido', dataIndex: 'buy_order_folio', key: 'folio', render: (v: string | undefined, r: OwedToDeliveryman) => v ?? r.buy_order_id },
    { title: 'Tienda', dataIndex: 'subsidiary_name', key: 'subsidiary', ellipsis: true },
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'deliveryman', ellipsis: true },
    { title: 'Monto', dataIndex: 'amount', key: 'amount', render: money },
    {
      title: 'Estado',
      key: 'status',
      render: (_: unknown, r: OwedToDeliveryman) => <Tag>{r.status_label ?? r.status}</Tag>,
    },
  ];

  return (
    <>
      {error && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={errorMessage(error)} />}
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={12}>
          <Card
            title="Los repartidores deben a las tiendas"
            extra={<Statistic title="Total" value={Number(d?.owed_by_deliverymen_total ?? 0)} precision={2} prefix="$" />}
          >
            <Table<OwedByDeliveryman>
              dataSource={d?.owed_by_deliverymen ?? []}
              columns={byDeliverymen}
              rowKey="id"
              loading={isLoading}
              size="small"
              scroll={{ x: 'max-content' }}
              pagination={{ pageSize: 10, showTotal: (t) => `${t} adeudos` }}
            />
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card
            title="Las tiendas deben a los repartidores"
            extra={<Statistic title="Total" value={Number(d?.owed_to_deliverymen_total ?? 0)} precision={2} prefix="$" />}
          >
            <Table<OwedToDeliveryman>
              dataSource={d?.owed_to_deliverymen ?? []}
              columns={toDeliverymen}
              rowKey="id"
              loading={isLoading}
              size="small"
              scroll={{ x: 'max-content' }}
              pagination={{ pageSize: 10, showTotal: (t) => `${t} adeudos` }}
            />
          </Card>
        </Col>
      </Row>
    </>
  );
}
