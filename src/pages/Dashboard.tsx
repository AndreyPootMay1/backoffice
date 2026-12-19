import { Row, Col, Card, Statistic, Table, Typography, Spin, Alert, Grid, Tooltip, Button } from 'antd';
import type { TableColumnsType } from 'antd';
import {
  ShoppingCartOutlined, UserOutlined, CarOutlined, DollarOutlined,
  RiseOutlined, FallOutlined, MinusOutlined, EyeOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { dashboardApi } from '@/api/dashboard';
import { StatusTag } from '@/components/common/StatusTag';
import {
  STORE_STATUS, DELIVERY_STATUS, ASSIGNMENT_STATUS,
  TICKET_STATUS, TICKET_PRIORITY, TICKET_USER_TYPE,
} from '@/constants/enums';
import dayjs from 'dayjs';

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface KpiCard {
  value: number;
  previous?: number | null;
  delta_pct?: number | null;
  trend?: 'up' | 'down' | 'flat';
}

interface KpiCards {
  gmv?: KpiCard;
  opu_revenue?: KpiCard;
  total_orders?: KpiCard;
  delivered_orders?: KpiCard;
  cancelled_orders?: KpiCard;
  new_customers?: KpiCard;
  new_deliverymen?: KpiCard;
  new_subsidiaries?: KpiCard;
  avg_ticket?: KpiCard;
  cancel_rate?: KpiCard;
  open_support_tickets?: KpiCard;
}

// Shapes below mirror the raw columns of the backing DB views/tables exactly
// (see adminapi/modules/v1/controllers/DashboardController.php and
// app/models/graphs/*.php) — asArray() results, no fields() filtering.
type NegativeWalletRow = {
  id: number;
  deliveryman_auth_id: number;
  balance: number | string;
  deliverymanAuth?: {
    username?: string;
    email?: string;
    deliverymanProfile?: { full_name?: string } | null;
  } | null;
};

type PendingSettlementRow = {
  id: number;
  subsidiary_name: string;
  period_start: number | string;
  period_end: number | string;
  total_sales: number | string;
  total_commission: number | string;
  total_payout: number | string;
};

type OpenIssueRow = {
  id: number;
  issue_type: string;
  resolution_status: string;
  created_at: string;
  buy_order_id?: number | null;
  buy_order_folio?: string | null;
  deliveryman_name?: string | null;
};

type StatusBreakdownRow = {
  delivery_status: number;
  total: number;
};

type TopSubsidiaryRow = {
  subsidiary_id: number;
  subsidiary_name: string;
  total_orders: number;
  gmv: number | string;
};

type TopDeliverymanRow = {
  deliveryman_id: number;
  deliveryman_name: string;
  deliveries: number;
  earnings: number | string;
};

type LatestTicketRow = {
  id: number;
  ticket_number?: string;
  user_type: number;
  priority: number;
  subject: string;
  status: number;
  created_at: string;
};

type LatestAssignmentRow = {
  id: number;
  buy_order_id: number;
  deliveryman_auth_id: number;
  assignment_status: number;
  created_at: string;
  buyOrder?: { buy_order_folio?: string; order_deliveryman_status?: number; order_store_status?: number } | null;
  deliverymanAuth?: { username?: string; email?: string } | null;
  deliverymanProfile?: { full_name?: string } | null;
};

type DailyRow = { day: string; total_orders: number; gmv: number | string };
type Last12MonthsRow = { label: string; total_orders: number };
type HeatmapRow = { hour_of_day: number; day_of_week: number; total: number };

const DAY_OF_WEEK_LABELS: Record<number, string> = {
  1: 'Domingo', 2: 'Lunes', 3: 'Martes', 4: 'Miércoles',
  5: 'Jueves', 6: 'Viernes', 7: 'Sábado',
};

function TrendIcon({ trend }: { trend?: string }) {
  if (trend === 'up')   return <RiseOutlined style={{ color: '#52c41a', marginLeft: 4 }} />;
  if (trend === 'down') return <FallOutlined  style={{ color: '#ff4d4f', marginLeft: 4 }} />;
  return <MinusOutlined style={{ color: '#8c8c8c', marginLeft: 4 }} />;
}

function KpiCard({
  title, value, card, prefix, precision = 0, color,
}: {
  title: string;
  value: number;
  card?: KpiCard;
  prefix?: React.ReactNode;
  precision?: number;
  color?: string;
}) {
  return (
    <Card size="small" style={{ height: '100%' }}>
      <Statistic
        title={
          <span>
            {title}
            {card && <TrendIcon trend={card.trend} />}
            {card?.delta_pct != null && (
              <span style={{ fontSize: 11, color: '#8c8c8c', marginLeft: 4 }}>
                {card.delta_pct > 0 ? '+' : ''}{card.delta_pct.toFixed(1)}%
              </span>
            )}
          </span>
        }
        value={value}
        precision={precision}
        prefix={prefix}
        valueStyle={{ color: color ?? '#ec4899', fontSize: 22 }}
      />
    </Card>
  );
}

export default function DashboardPage() {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const navigate = useNavigate();

  const { data: kpisRes, isLoading: kpisLoading, error: kpisError } = useQuery({
    queryKey: ['dashboard-kpis'],
    queryFn: () => dashboardApi.kpis(),
    refetchInterval: 60_000,
  });

  const { data: latestOrdersRes } = useQuery({
    queryKey: ['dashboard-latest-orders'],
    queryFn: () => dashboardApi.latestOrders(),
    refetchInterval: 30_000,
  });

  const { data: onlineRes } = useQuery({
    queryKey: ['dashboard-online-deliverymen'],
    queryFn: () => dashboardApi.onlineDeliverymen(),
    refetchInterval: 15_000,
  });

  const { data: topProductsRes } = useQuery({
    queryKey: ['dashboard-top-products'],
    queryFn: () => dashboardApi.topProducts(),
  });

  const {
    data: negativeWalletsRes, isLoading: negativeWalletsLoading, error: negativeWalletsError,
  } = useQuery({
    queryKey: ['dashboard-negative-wallets'],
    queryFn: () => dashboardApi.negativeWallets(),
    refetchInterval: 60_000,
  });

  const { data: pendingSettlementsRes, isLoading: pendingSettlementsLoading, error: pendingSettlementsError } = useQuery({
    queryKey: ['dashboard-pending-settlements'],
    queryFn: () => dashboardApi.pendingSettlements(),
  });

  const { data: openIssuesRes, isLoading: openIssuesLoading, error: openIssuesError } = useQuery({
    queryKey: ['dashboard-open-issues'],
    queryFn: () => dashboardApi.openIssues(),
    refetchInterval: 60_000,
  });

  const { data: statusBreakdownRes, isLoading: statusBreakdownLoading, error: statusBreakdownError } = useQuery({
    queryKey: ['dashboard-status-breakdown'],
    queryFn: () => dashboardApi.statusBreakdown(),
  });

  const { data: topSubsidiariesRes, isLoading: topSubsidiariesLoading, error: topSubsidiariesError } = useQuery({
    queryKey: ['dashboard-top-subsidiaries'],
    queryFn: () => dashboardApi.topSubsidiaries(),
  });

  const { data: topDeliverymenRes, isLoading: topDeliverymenLoading, error: topDeliverymenError } = useQuery({
    queryKey: ['dashboard-top-deliverymen'],
    queryFn: () => dashboardApi.topDeliverymen(),
  });

  const { data: latestTicketsRes, isLoading: latestTicketsLoading, error: latestTicketsError } = useQuery({
    queryKey: ['dashboard-latest-tickets'],
    queryFn: () => dashboardApi.latestTickets(),
    refetchInterval: 30_000,
  });

  const { data: latestAssignmentsRes, isLoading: latestAssignmentsLoading, error: latestAssignmentsError } = useQuery({
    queryKey: ['dashboard-latest-assignments'],
    queryFn: () => dashboardApi.latestAssignments(),
    refetchInterval: 30_000,
  });

  const { data: dailyLast30Res, isLoading: dailyLast30Loading, error: dailyLast30Error } = useQuery({
    queryKey: ['dashboard-daily-last-30'],
    queryFn: () => dashboardApi.dailyLast30Days(),
  });

  const { data: last12MonthsRes, isLoading: last12MonthsLoading, error: last12MonthsError } = useQuery({
    queryKey: ['dashboard-last-12-months-orders'],
    queryFn: () => dashboardApi.last12MonthsOrders(),
  });

  const { data: heatmapRes, isLoading: heatmapLoading, error: heatmapError } = useQuery({
    queryKey: ['dashboard-orders-heatmap'],
    queryFn: () => dashboardApi.ordersHeatmap(),
  });

  type OrderRow = {
    id: number;
    buy_order_folio?: string;
    order_store_status: number;
    created_at: string;
    subsidiary?: { name: string };
    buyOrderPayments?: { total: string | number }[];
  };

  const kpis = (kpisRes?.data?.data ?? {}) as KpiCards;
  const latestOrders = (latestOrdersRes?.data?.data ?? []) as OrderRow[];
  const topProducts = (topProductsRes?.data?.data ?? []) as {
    item_name?: string;
    subsidiary_name?: string;
    subsidiary_id?: number;
    total_sold?: number;
  }[];

  const negativeWallets = (negativeWalletsRes?.data?.data ?? []) as NegativeWalletRow[];
  const pendingSettlements = (pendingSettlementsRes?.data?.data ?? []) as PendingSettlementRow[];
  const openIssues = (openIssuesRes?.data?.data ?? []) as OpenIssueRow[];
  const statusBreakdown = (statusBreakdownRes?.data?.data ?? []) as StatusBreakdownRow[];
  const topSubsidiaries = (topSubsidiariesRes?.data?.data ?? []) as TopSubsidiaryRow[];
  const topDeliverymen = (topDeliverymenRes?.data?.data ?? []) as TopDeliverymanRow[];
  const latestTickets = (latestTicketsRes?.data?.data ?? []) as LatestTicketRow[];
  const latestAssignments = (latestAssignmentsRes?.data?.data ?? []) as LatestAssignmentRow[];
  const dailyLast30 = (dailyLast30Res?.data?.data ?? []) as DailyRow[];
  const last12Months = (last12MonthsRes?.data?.data ?? []) as Last12MonthsRow[];
  const heatmapTopSlots = ((heatmapRes?.data?.data ?? []) as HeatmapRow[])
    .slice()
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const statusBreakdownTotal = statusBreakdown.reduce((sum, r) => sum + Number(r.total), 0);

  if (kpisError) {
    return <Alert type="error" message="Error al cargar el dashboard" />;
  }

  const orderColumns: TableColumnsType<OrderRow> = [
    {
      title: '',
      key: 'view',
      width: 40,
      render: (_, r) => (
        <Tooltip title="Ver pedido">
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/orders?id=${r.id}`)}
          />
        </Tooltip>
      ),
    },
    {
      title: 'Folio',
      dataIndex: 'buy_order_folio',
      key: 'folio',
      width: 90,
      render: (v: string, r) => v ?? `#${r.id}`,
    },
    {
      title: 'Tienda',
      dataIndex: ['subsidiary', 'name'],
      key: 'store',
      ellipsis: true,
      responsive: ['sm'],
    },
    {
      title: 'Estado',
      dataIndex: 'order_store_status',
      key: 'status',
      render: (v: number) => <StatusTag map={STORE_STATUS} value={v} />,
    },
    {
      title: 'Total',
      key: 'total',
      render: (_, r) => {
        const t = r.buyOrderPayments?.[0]?.total;
        return t != null ? `$${Number(t).toFixed(2)}` : '—';
      },
      width: 90,
    },
    {
      title: 'Fecha',
      dataIndex: 'created_at',
      key: 'date',
      render: (_, r) => {
        return r.created_at ? dayjs(r.created_at).format('DD/MM/YYYY') : '—';
      },
      width: 110,
      responsive: ['lg'],
    },
  ];

  const productColumns = [
    { title: 'Producto', dataIndex: 'item_name', key: 'name', ellipsis: true },
    { title: 'Tienda',   dataIndex: 'subsidiary_name', key: 'store', ellipsis: true, responsive: ['sm'] as ('sm')[] },
    { title: 'Vendidos', dataIndex: 'total_sold', key: 'sold' },
  ];

  const negativeWalletColumns: TableColumnsType<NegativeWalletRow> = [
    {
      title: 'Repartidor',
      key: 'name',
      render: (_, r) => r.deliverymanAuth?.deliverymanProfile?.full_name ?? r.deliverymanAuth?.username ?? r.deliverymanAuth?.email ?? `#${r.deliveryman_auth_id}`,
    },
    {
      title: 'Saldo',
      dataIndex: 'balance',
      key: 'balance',
      render: (v) => <span style={{ color: '#ff4d4f', fontWeight: 600 }}>${Number(v).toFixed(2)}</span>,
    },
  ];

  const settlementColumns: TableColumnsType<PendingSettlementRow> = [
    { title: 'Sucursal', dataIndex: 'subsidiary_name', key: 'name', ellipsis: true },
    {
      title: 'Periodo',
      key: 'period',
      render: (_, r) => `${dayjs.unix(Number(r.period_start)).format('DD/MM')} - ${dayjs.unix(Number(r.period_end)).format('DD/MM/YYYY')}`,
      responsive: ['sm'],
    },
    { title: 'Ventas', dataIndex: 'total_sales', key: 'sales', render: (v) => `$${Number(v).toFixed(2)}` },
    { title: 'A pagar', dataIndex: 'total_payout', key: 'payout', render: (v) => `$${Number(v).toFixed(2)}` },
  ];

  const issueColumns: TableColumnsType<OpenIssueRow> = [
    { title: 'Tipo', dataIndex: 'issue_type', key: 'type', ellipsis: true },
    {
      title: 'Pedido',
      key: 'order',
      render: (_, r) => r.buy_order_folio ?? (r.buy_order_id ? `#${r.buy_order_id}` : '—'),
      responsive: ['sm'],
    },
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'dm', render: (v) => v ?? '—' },
    { title: 'Estado', dataIndex: 'resolution_status', key: 'status' },
    {
      title: 'Fecha',
      dataIndex: 'created_at',
      key: 'date',
      render: (v) => (v ? dayjs(v).format('DD/MM HH:mm') : '—'),
      responsive: ['lg'],
    },
  ];

  const topSubsidiaryColumns: TableColumnsType<TopSubsidiaryRow> = [
    { title: 'Sucursal', dataIndex: 'subsidiary_name', key: 'name', ellipsis: true },
    { title: 'Pedidos', dataIndex: 'total_orders', key: 'orders' },
    { title: 'GMV', dataIndex: 'gmv', key: 'gmv', render: (v) => `$${Number(v).toFixed(2)}` },
  ];

  const topDeliverymanColumns: TableColumnsType<TopDeliverymanRow> = [
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'name', ellipsis: true },
    { title: 'Entregas', dataIndex: 'deliveries', key: 'deliveries' },
    { title: 'Ganancias', dataIndex: 'earnings', key: 'earnings', render: (v) => `$${Number(v).toFixed(2)}` },
  ];

  const ticketColumns: TableColumnsType<LatestTicketRow> = [
    { title: 'Asunto', dataIndex: 'subject', key: 'subject', ellipsis: true },
    {
      title: 'Origen',
      dataIndex: 'user_type',
      key: 'user_type',
      render: (v: number) => TICKET_USER_TYPE[v] ?? v,
      responsive: ['sm'],
      width: 90,
    },
    {
      title: 'Prioridad',
      dataIndex: 'priority',
      key: 'priority',
      render: (v: number) => <StatusTag map={TICKET_PRIORITY} value={v} />,
      width: 90,
    },
    {
      title: 'Estado',
      dataIndex: 'status',
      key: 'status',
      render: (v: number) => <StatusTag map={TICKET_STATUS} value={v} />,
      width: 110,
    },
    {
      title: 'Fecha',
      dataIndex: 'created_at',
      key: 'date',
      render: (v) => (v ? dayjs(v).format('DD/MM/YYYY') : '—'),
      responsive: ['lg'],
    },
  ];

  const assignmentColumns: TableColumnsType<LatestAssignmentRow> = [
    { title: 'Pedido', key: 'order', render: (_, r) => r.buyOrder?.buy_order_folio ?? `#${r.buy_order_id}` },
    {
      title: 'Repartidor',
      key: 'dm',
      render: (_, r) => r.deliverymanProfile?.full_name ?? r.deliverymanAuth?.username ?? r.deliverymanAuth?.email ?? `#${r.deliveryman_auth_id}`,
      ellipsis: true,
    },
    {
      // Estado real del pedido; la asignación solo dice si la oferta se aceptó.
      title: 'Estado del pedido',
      key: 'order_status',
      render: (_, r) => {
        const store = r.buyOrder?.order_store_status;
        const delivery = r.buyOrder?.order_deliveryman_status;
        // Si la tienda lo canceló antes de que el reparto terminara, manda ese estado.
        if ((store === 6 || store === 7) && (delivery == null || delivery < 8)) {
          return <StatusTag map={STORE_STATUS} value={store} />;
        }
        return delivery ? <StatusTag map={DELIVERY_STATUS} value={delivery} /> : '—';
      },
      width: 150,
    },
    {
      title: 'Oferta',
      dataIndex: 'assignment_status',
      key: 'status',
      render: (v: number) => <StatusTag map={ASSIGNMENT_STATUS} value={v} />,
      width: 110,
      responsive: ['lg'],
    },
    {
      title: 'Fecha',
      dataIndex: 'created_at',
      key: 'date',
      render: (v) => (v ? dayjs(v).format('DD/MM HH:mm') : '—'),
      responsive: ['lg'],
    },
    {
      title: '',
      key: 'view',
      width: 70,
      render: (_, r) => (
        <Button size="small" type="link" onClick={() => navigate(`/orders/${r.buy_order_id}/tracking`)}>
          Ver
        </Button>
      ),
    },
  ];

  const dailyColumns: TableColumnsType<DailyRow> = [
    { title: 'Día', dataIndex: 'day', key: 'day', render: (v) => dayjs(v).format('DD/MM') },
    { title: 'Pedidos', dataIndex: 'total_orders', key: 'orders' },
    { title: 'GMV', dataIndex: 'gmv', key: 'gmv', render: (v) => `$${Number(v).toFixed(2)}` },
  ];

  const last12MonthsColumns: TableColumnsType<Last12MonthsRow> = [
    { title: 'Mes', dataIndex: 'label', key: 'label' },
    { title: 'Pedidos', dataIndex: 'total_orders', key: 'orders' },
  ];

  const heatmapColumns: TableColumnsType<HeatmapRow> = [
    {
      title: 'Día',
      dataIndex: 'day_of_week',
      key: 'day',
      render: (v: number) => DAY_OF_WEEK_LABELS[v] ?? v,
    },
    { title: 'Hora', dataIndex: 'hour_of_day', key: 'hour', render: (v: number) => `${v}:00` },
    { title: 'Pedidos', dataIndex: 'total', key: 'total' },
  ];

  const colSpan = isMobile
    ? { xs: 12, sm: 12, md: 8, xl: 4 }
    : { xs: 12, sm: 8, md: 6, xl: 4 };

  return (
    <Spin spinning={kpisLoading}>
      <Title level={isMobile ? 4 : 3} style={{ marginBottom: 16 }}>Dashboard</Title>

      {/* Row 1: primary KPIs */}
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={12} md={6}>
          <KpiCard
            title="Pedidos (MTD)"
            value={kpis.total_orders?.value ?? 0}
            card={kpis.total_orders}
            prefix={<ShoppingCartOutlined />}
            color="#ec4899"
          />
        </Col>
        <Col xs={12} sm={12} md={6}>
          <KpiCard
            title="GMV (MTD)"
            value={kpis.gmv?.value ?? 0}
            card={kpis.gmv}
            prefix={<DollarOutlined />}
            precision={2}
            color="#52c41a"
          />
        </Col>
        <Col xs={12} sm={12} md={6}>
          <KpiCard
            title="Nuevos clientes"
            value={kpis.new_customers?.value ?? 0}
            card={kpis.new_customers}
            prefix={<UserOutlined />}
            color="#fa8c16"
          />
        </Col>
        <Col xs={12} sm={12} md={6}>
          <Card size="small" style={{ height: '100%' }}>
            <Statistic
              title="Online ahora"
              value={onlineRes?.data?.data?.count ?? 0}
              prefix={<CarOutlined />}
              valueStyle={{ color: '#13c2c2', fontSize: 22 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Row 2: secondary KPIs */}
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col {...colSpan}>
          <KpiCard title="Ingresos OPU"   value={kpis.opu_revenue?.value ?? 0}       card={kpis.opu_revenue}       precision={2} color="#722ed1" />
        </Col>
        <Col {...colSpan}>
          <KpiCard title="Entregados"      value={kpis.delivered_orders?.value ?? 0}  card={kpis.delivered_orders}  color="#52c41a" />
        </Col>
        <Col {...colSpan}>
          <KpiCard title="Cancelados"      value={kpis.cancelled_orders?.value ?? 0}  card={kpis.cancelled_orders}  color="#ff4d4f" />
        </Col>
        <Col {...colSpan}>
          <KpiCard title="Ticket prom."    value={kpis.avg_ticket?.value ?? 0}        card={kpis.avg_ticket}        precision={2} color="#ec4899" />
        </Col>
        <Col {...colSpan}>
          <KpiCard title="Repartidores"    value={kpis.new_deliverymen?.value ?? 0}   card={kpis.new_deliverymen}   color="#fa8c16" />
        </Col>
        <Col {...colSpan}>
          <KpiCard title="Tickets abiertos" value={kpis.open_support_tickets?.value ?? 0} color="#ff4d4f" />
        </Col>
      </Row>

      {/* Tables */}
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={14}>
          <Card title="Últimos pedidos" size="small">
            <Table
              dataSource={latestOrders}
              columns={orderColumns}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ x: 'max-content' }}
            />
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card title="Top productos (30 días)" size="small">
            <Table
              dataSource={topProducts}
              columns={productColumns}
              rowKey={(r) => `${r.item_name}-${r.subsidiary_id}`}
              pagination={false}
              size="small"
            />
          </Card>
        </Col>
      </Row>

      {/* Row 3: Wallets en negativo — máxima prioridad, es dinero */}
      <Row gutter={[12, 12]} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card title="Wallets de repartidores en negativo" size="small">
            {negativeWalletsError ? (
              <Alert type="error" showIcon message="Error al cargar wallets en negativo" />
            ) : !negativeWalletsLoading && negativeWallets.length === 0 ? (
              <Alert type="success" showIcon message="Sin wallets en negativo" />
            ) : (
              <>
                {!negativeWalletsLoading && negativeWallets.length > 0 && (
                  <Alert
                    type="error"
                    showIcon
                    message={`${negativeWallets.length} repartidor(es) con saldo negativo`}
                    style={{ marginBottom: 8 }}
                  />
                )}
                <Table
                  dataSource={negativeWallets}
                  columns={negativeWalletColumns}
                  rowKey="id"
                  loading={negativeWalletsLoading}
                  pagination={false}
                  size="small"
                />
              </>
            )}
          </Card>
        </Col>
      </Row>

      {/* Row 4: Liquidaciones pendientes + Issues abiertos */}
      <Row gutter={[12, 12]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={12}>
          <Card title="Liquidaciones pendientes" size="small">
            {pendingSettlementsError ? (
              <Alert type="error" message="Error al cargar liquidaciones" />
            ) : (
              <Table
                dataSource={pendingSettlements}
                columns={settlementColumns}
                rowKey="id"
                loading={pendingSettlementsLoading}
                pagination={false}
                size="small"
                scroll={{ x: 'max-content' }}
              />
            )}
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card title="Problemas de entrega abiertos" size="small">
            {openIssuesError ? (
              <Alert type="error" message="Error al cargar problemas de entrega" />
            ) : (
              <Table
                dataSource={openIssues}
                columns={issueColumns}
                rowKey="id"
                loading={openIssuesLoading}
                pagination={false}
                size="small"
                scroll={{ x: 'max-content' }}
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* Row 5: Desglose de pedidos por estado (últimos 7 días) */}
      <Row gutter={[12, 12]} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card title="Pedidos por estado de entrega (7 días)" size="small">
            {statusBreakdownError ? (
              <Alert type="error" message="Error al cargar el desglose de estados" />
            ) : (
              <Table
                dataSource={statusBreakdown}
                columns={[
                  {
                    title: 'Estado',
                    dataIndex: 'delivery_status',
                    key: 'status',
                    render: (v: number) => <StatusTag map={DELIVERY_STATUS} value={v} />,
                  },
                  { title: 'Pedidos', dataIndex: 'total', key: 'total' },
                  {
                    title: '%',
                    key: 'pct',
                    render: (_, r) => (statusBreakdownTotal ? `${((r.total / statusBreakdownTotal) * 100).toFixed(1)}%` : '—'),
                  },
                ] as TableColumnsType<StatusBreakdownRow>}
                rowKey="delivery_status"
                loading={statusBreakdownLoading}
                pagination={false}
                size="small"
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* Row 6: Rankings — top sucursales / top repartidores */}
      <Row gutter={[12, 12]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={12}>
          <Card title="Top sucursales (GMV del mes)" size="small">
            {topSubsidiariesError ? (
              <Alert type="error" message="Error al cargar el ranking de sucursales" />
            ) : (
              <Table
                dataSource={topSubsidiaries}
                columns={topSubsidiaryColumns}
                rowKey="subsidiary_id"
                loading={topSubsidiariesLoading}
                pagination={false}
                size="small"
              />
            )}
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card title="Top repartidores (semana)" size="small">
            {topDeliverymenError ? (
              <Alert type="error" message="Error al cargar el ranking de repartidores" />
            ) : (
              <Table
                dataSource={topDeliverymen}
                columns={topDeliverymanColumns}
                rowKey="deliveryman_id"
                loading={topDeliverymenLoading}
                pagination={false}
                size="small"
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* Row 7: Últimos tickets de soporte / últimas asignaciones */}
      <Row gutter={[12, 12]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={12}>
          <Card title="Últimos tickets de soporte" size="small">
            {latestTicketsError ? (
              <Alert type="error" message="Error al cargar tickets" />
            ) : (
              <Table
                dataSource={latestTickets}
                columns={ticketColumns}
                rowKey="id"
                loading={latestTicketsLoading}
                pagination={false}
                size="small"
                scroll={{ x: 'max-content' }}
              />
            )}
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card title="Últimas asignaciones a repartidor" size="small">
            {latestAssignmentsError ? (
              <Alert type="error" message="Error al cargar asignaciones" />
            ) : (
              <Table
                dataSource={latestAssignments}
                columns={assignmentColumns}
                rowKey="id"
                loading={latestAssignmentsLoading}
                pagination={false}
                size="small"
                scroll={{ x: 'max-content' }}
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* Row 8: Tendencias — 30 días / 12 meses / horas pico */}
      <Row gutter={[12, 12]} style={{ marginTop: 16, marginBottom: 16 }}>
        <Col xs={24} xl={8}>
          <Card title="Pedidos y GMV — últimos 30 días" size="small">
            {dailyLast30Error ? (
              <Alert type="error" message="Error al cargar la tendencia diaria" />
            ) : (
              <Table
                dataSource={dailyLast30}
                columns={dailyColumns}
                rowKey="day"
                loading={dailyLast30Loading}
                pagination={{ pageSize: 7, size: 'small' }}
                size="small"
              />
            )}
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="Pedidos — últimos 12 meses" size="small">
            {last12MonthsError ? (
              <Alert type="error" message="Error al cargar la tendencia mensual" />
            ) : (
              <Table
                dataSource={last12Months}
                columns={last12MonthsColumns}
                rowKey="label"
                loading={last12MonthsLoading}
                pagination={{ pageSize: 6, size: 'small' }}
                size="small"
              />
            )}
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="Horas de mayor demanda (30 días)" size="small">
            {heatmapError ? (
              <Alert type="error" message="Error al cargar el mapa de demanda" />
            ) : (
              <Table
                dataSource={heatmapTopSlots}
                columns={heatmapColumns}
                rowKey={(r) => `${r.day_of_week}-${r.hour_of_day}`}
                loading={heatmapLoading}
                pagination={false}
                size="small"
              />
            )}
          </Card>
        </Col>
      </Row>
    </Spin>
  );
}
