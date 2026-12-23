import { useState } from 'react';
import {
  Table, Button, Space, Drawer, Descriptions, Select, Tabs, Empty, Tag,
  Form, Input, Checkbox, Popconfirm, Typography, App, Row, Col, Card, Grid, Tooltip,
} from 'antd';
import { EyeOutlined, EditOutlined, DeleteOutlined, UserAddOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ordersApi, BuyOrder, type OrderSchedule } from '@/api/orders';
import { StatusTag } from '@/components/common/StatusTag';
import dayjs from 'dayjs';
import { useDrawerWidth } from '@/components/common/ResourceTable';
import { STORE_STATUS, DELIVERY_STATUS, ASSIGNMENT_STATUS } from '@/constants/enums';
import type { TablePaginationConfig } from 'antd/es/table';
import { useHasPermission } from '@/hooks/usePermission';

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface OrderItem {
  id: number;
  item_name: string;
  quantity: number;
  unit_price: string;
  total: string;
}

interface OrderPayment {
  id: number;
  source: string;
  pay_status: string;
  payment_method: string;
  payment_folio?: string;
  total: string;
  payment_total: string;
  payment_concept_type?: number;
  cancelled: number;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  stripe: 'Tarjeta (en línea)',
  transfer: 'Transferencia',
  mercado_pago: 'Mercado Pago',
  paypal: 'PayPal',
  other: 'Otro',
};

// pay_status: el backend escribe 'approved' y 'paid' para "pagado";
// 'rejected' significa reembolsado (nombre heredado).
const PAY_STATUS: Record<string, { label: string; color: string }> = {
  approved: { label: 'Pagado', color: 'green' },
  paid: { label: 'Pagado', color: 'green' },
  pending: { label: 'Pendiente', color: 'gold' },
  in_process: { label: 'Por confirmar', color: 'gold' },
  rejected: { label: 'Reembolsado', color: 'default' },
  cancelled: { label: 'Cancelado', color: 'default' },
  has_error: { label: 'Con error', color: 'red' },
};

const PAYMENT_CONCEPT: Record<number, string> = {
  1: 'Cliente → Plataforma (productos + envío)',
  2: 'Repartidor → Tienda (solo productos)',
};

interface OrderAssignment {
  id: number;
  deliveryman_auth_id: number;
  assignment_status: number;
  seen: boolean | number;
  reason_cancellation?: string;
  accepted_at?: string;
  cancelled_at?: string;
  created_at?: string;
  deliverymanProfile?: { full_name?: string };
}

interface OrderTax {
  id: number;
  tax_name: string;
  tax_type: string;
  taxable_base: string;
  tax_rate: string;
  amount: string;
}

interface OrderTip {
  id: number;
  deliveryman_auth_id: number;
  amount: number;
  status: string;
  payment_method: string;
  created_at?: string;
}

interface OrderDetail extends BuyOrder {
  schedule?: OrderSchedule;
  buyOrderItems?: OrderItem[];
  buyOrderPayments?: OrderPayment[];
  buyOrderAssignments?: OrderAssignment[];
  buyOrderTaxes?: OrderTax[];
  buyOrderTips?: OrderTip[];
  cancellation_reason?: string;
}

const STORE_STATUS_OPTIONS = Object.entries(STORE_STATUS).map(([v, d]) => ({
  value: Number(v),
  label: d.label,
}));

export default function OrdersPage() {
  // Solo oculta las acciones: el servidor exige manage_orders.
  const canManage = useHasPermission('manage_orders');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const drawerWidth = useDrawerWidth(520);

  const [page, setPage]                 = useState(1);
  const [pageSize, setPageSize]         = useState(20);
  const [storeStatus, setStoreStatus]   = useState<number>();
  const [viewOrder, setViewOrder]       = useState<BuyOrder | null>(null);
  const [statusDrawer, setStatusDrawer] = useState<BuyOrder | null>(null);
  const [assignDrawer, setAssignDrawer] = useState<BuyOrder | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['orders', page, pageSize, storeStatus],
    queryFn: () =>
      ordersApi.list({
        page,
        'per-page': pageSize,
        ...(storeStatus != null && { 'BuyOrdersSearch[order_store_status]': storeStatus }),
      }),
  });

  const { data: dmListRes } = useQuery({
    queryKey: ['deliverymen-list'],
    queryFn: () => ordersApi.deliverymenList(),
  });

  const { data: orderDetailRes } = useQuery({
    queryKey: ['order-detail', viewOrder?.id],
    queryFn: () => ordersApi.view(viewOrder!.id),
    enabled: !!viewOrder,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => ordersApi.delete(id),
    onSuccess: () => { message.success('Pedido eliminado'); qc.invalidateQueries({ queryKey: ['orders'] }); },
    onError: () => message.error('No se pudo eliminar'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: number }) =>
      ordersApi.changeStatus(id, String(status)),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['orders'] });
      setStatusDrawer(null);
    },
    onError: () => message.error('No se pudo actualizar'),
  });

  const [failOrder, setFailOrder] = useState<number | null>(null);
  const failMutation = useMutation({
    mutationFn: (v: { id: number; reason: string; compensate: boolean }) =>
      ordersApi.markDeliveryFailed(v.id, v.reason, v.compensate),
    onSuccess: (res) => {
      message.success('Entrega marcada como fallida');
      if (res.data?.data?.manual_refund_required) message.warning('Reembolsa al cliente manualmente.', 10);
      qc.invalidateQueries({ queryKey: ['orders'] });
      setFailOrder(null);
      setViewOrder(null);
    },
    onError: () => message.error('No se pudo marcar como fallida'),
  });

  const assignMutation = useMutation({
    mutationFn: ({ id, dmId }: { id: number; dmId: number }) =>
      ordersApi.assignDeliveryman(id, dmId),
    onSuccess: () => {
      message.success('Repartidor asignado');
      qc.invalidateQueries({ queryKey: ['orders'] });
      setAssignDrawer(null);
    },
    // El backend explica por qué (sin vehículo aprobado, ya recogido...).
    onError: (e: { response?: { data?: { message?: string } } }) => message.error(e.response?.data?.message ?? 'No se pudo asignar'),
  });

  const orders     = data?.data?.data?.items ?? [];
  const pagination = data?.data?.data?.pagination;
  const dmList     = (dmListRes?.data?.data ?? []) as {
    id: number;
    phone?: string;
    full_name?: string;
  }[];

  const orderDetail = (orderDetailRes?.data?.data ?? viewOrder) as OrderDetail | null;

  const tableChange = (p: TablePaginationConfig) => {
    setPage(p.current ?? 1);
    setPageSize(p.pageSize ?? 20);
  };

  const columns = [
    {
      title: 'Folio',
      dataIndex: 'buy_order_folio',
      key: 'folio',
      width: 120,
      ellipsis: true,
    },
    {
      title: 'Tienda',
      dataIndex: 'subsidiary_name',
      key: 'subsidiary',
      ellipsis: true,
      responsive: ['sm'] as ('sm')[],
    },
    {
      title: 'Estado',
      dataIndex: 'order_store_status',
      key: 'store_status',
      render: (v: number) => <StatusTag map={STORE_STATUS} value={v} />,
    },
    {
      title: 'Envío',
      dataIndex: 'order_deliveryman_status',
      key: 'delivery_status',
      render: (v: number) => v ? <StatusTag map={DELIVERY_STATUS} value={v} /> : '—',
      responsive: ['md'] as ('md')[],
    },
    {
      title: 'Total',
      dataIndex: 'payment_total',
      key: 'total',
      render: (v: number | null) => v != null ? `$${Number(v).toFixed(2)}` : '—',
      width: 90,
    },
    {
      title: 'Fecha',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 110,
      render: (v: string) => v ? dayjs(v).format('DD/MM/YYYY') : '—',
      responsive: ['lg'] as ('lg')[],
    },
    {
      title: '',
      key: 'actions',
      fixed: 'right' as const,
      width: isMobile ? 80 : 150,
      render: (_: unknown, record: BuyOrder) => (
        <Space size={4}>
          <Tooltip title="Ver detalle">
            <Button size="small" icon={<EyeOutlined />} onClick={() => setViewOrder(record)} />
          </Tooltip>
          {canManage && (
            <Tooltip title="Cambiar estado">
              <Button size="small" icon={<EditOutlined />} onClick={() => setStatusDrawer(record)} />
            </Tooltip>
          )}
          {canManage && !isMobile && (
            <Tooltip title="Asignar repartidor">
              <Button size="small" icon={<UserAddOutlined />} onClick={() => setAssignDrawer(record)} />
            </Tooltip>
          )}
          {canManage && (
            <Popconfirm title="¿Eliminar?" onConfirm={() => deleteMutation.mutate(record.id)} okText="Sí" cancelText="No">
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Row justify="space-between" align="middle" style={{ marginBottom: 12 }}>
        <Col>
          <Title level={isMobile ? 4 : 3} style={{ margin: 0 }}>Pedidos</Title>
        </Col>
        <Col>
          <Select
            placeholder="Estado tienda"
            allowClear
            style={{ width: isMobile ? 150 : 200 }}
            value={storeStatus}
            onChange={(v) => { setStoreStatus(v); setPage(1); }}
            options={STORE_STATUS_OPTIONS}
            size={isMobile ? 'small' : 'middle'}
          />
        </Col>
      </Row>

      <Card styles={{ body: { padding: isMobile ? '8px 0' : 24 } }}>
        <Table
          dataSource={orders}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: pagination?.currentPage ?? page,
            pageSize: pagination?.pageSize ?? pageSize,
            total: pagination?.totalCount ?? 0,
            showSizeChanger: !isMobile,
            showTotal: isMobile ? undefined : (t) => `${t} pedidos`,
            size: isMobile ? 'small' : 'default',
          }}
          onChange={tableChange}
          size="small"
        />
      </Card>

      {/* Detail Drawer */}
      <Drawer title={`Pedido ${viewOrder?.buy_order_folio ?? ''}`} open={!!viewOrder} onClose={() => setViewOrder(null)} width={drawerWidth}>
        {orderDetail && (
          <Tabs
            defaultActiveKey="resumen"
            items={[
              {
                key: 'resumen',
                label: 'Resumen',
                children: (
                  <Descriptions column={1} bordered size="small">
                    <Descriptions.Item label="Folio">{orderDetail.buy_order_folio}</Descriptions.Item>
                    <Descriptions.Item label="Tienda">{orderDetail.subsidiary_name ?? `#${orderDetail.subsidiary_id}`}</Descriptions.Item>
                    <Descriptions.Item label="Estado tienda">
                      <StatusTag map={STORE_STATUS} value={orderDetail.order_store_status} />
                    </Descriptions.Item>
                    <Descriptions.Item label="Estado envío">
                      {orderDetail.order_deliveryman_status
                        ? <StatusTag map={DELIVERY_STATUS} value={orderDetail.order_deliveryman_status} />
                        : '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Total">
                      {orderDetail.payment_total != null ? `$${Number(orderDetail.payment_total).toFixed(2)}` : '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Método de pago">{PAYMENT_METHOD_LABELS[orderDetail.payment_method ?? ''] ?? orderDetail.payment_method ?? '—'}</Descriptions.Item>
                    <Descriptions.Item label="Para cuándo">
                      {orderDetail.schedule?.is_scheduled ? (
                        <>
                          <Tag color="orange">{orderDetail.schedule.label}</Tag>
                          <div style={{ fontSize: 12, color: '#888' }}>
                            Se busca repartidor desde {dayjs(orderDetail.schedule.search_opens_at).format('DD/MM/YYYY HH:mm')}
                            {orderDetail.schedule.search_started_at
                              ? ` · búsqueda iniciada ${dayjs(orderDetail.schedule.search_started_at).format('DD/MM/YYYY HH:mm')}`
                              : ''}
                          </div>
                        </>
                      ) : 'Lo antes posible'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Fecha">{orderDetail.created_at ? dayjs(orderDetail.created_at).format('DD/MM/YYYY') : '—'}</Descriptions.Item>
                    {orderDetail.cancellation_reason && (
                      <Descriptions.Item label="Razón de cancelación">{orderDetail.cancellation_reason}</Descriptions.Item>
                    )}
                    {/* Recogido, en camino o con el cliente: solo soporte puede cerrarlo. */}
                    {canManage && [3, 4, 5].includes(Number(orderDetail.order_deliveryman_status)) && (
                      <Descriptions.Item label="Incidencia">
                        <Button danger block onClick={() => setFailOrder(viewOrder!.id)}>
                          Marcar entrega fallida
                        </Button>
                      </Descriptions.Item>
                    )}
                    {canManage && isMobile && (
                      <Descriptions.Item label="">
                        <Button block onClick={() => { setViewOrder(null); setAssignDrawer(viewOrder); }}>
                          Asignar repartidor
                        </Button>
                      </Descriptions.Item>
                    )}
                  </Descriptions>
                ),
              },
              {
                key: 'items',
                label: `Productos (${orderDetail.buyOrderItems?.length ?? 0})`,
                children: (orderDetail.buyOrderItems?.length ?? 0) > 0 ? (
                  <Table
                    size="small"
                    rowKey="id"
                    pagination={false}
                    dataSource={orderDetail.buyOrderItems}
                    columns={[
                      { title: 'Producto', dataIndex: 'item_name', key: 'item_name' },
                      { title: 'Cant.', dataIndex: 'quantity', key: 'quantity', width: 60 },
                      { title: 'P. unit.', dataIndex: 'unit_price', key: 'unit_price', render: (v: string) => `$${Number(v).toFixed(2)}` },
                      { title: 'Total', dataIndex: 'total', key: 'total', render: (v: string) => `$${Number(v).toFixed(2)}` },
                    ]}
                  />
                ) : <Empty description="Sin productos" />,
              },
              {
                key: 'payments',
                label: `Pagos (${orderDetail.buyOrderPayments?.length ?? 0})`,
                children: (orderDetail.buyOrderPayments?.length ?? 0) > 0 ? (
                  <Table
                    size="small"
                    rowKey="id"
                    pagination={false}
                    dataSource={orderDetail.buyOrderPayments}
                    columns={[
                      {
                        title: 'Concepto',
                        dataIndex: 'payment_concept_type',
                        key: 'payment_concept_type',
                        render: (v?: number) => PAYMENT_CONCEPT[v ?? 1] ?? '—',
                      },
                      {
                        title: 'Método',
                        dataIndex: 'payment_method',
                        key: 'payment_method',
                        render: (v: string) => PAYMENT_METHOD_LABELS[v] ?? v ?? '—',
                      },
                      {
                        title: 'Estado',
                        dataIndex: 'pay_status',
                        key: 'pay_status',
                        render: (v: string, r: OrderPayment) => {
                          if (r.cancelled) return <Tag color="red">Cancelado</Tag>;
                          const st = PAY_STATUS[v];
                          return <Tag color={st?.color}>{st?.label ?? v}</Tag>;
                        },
                      },
                      { title: 'Folio', dataIndex: 'payment_folio', key: 'payment_folio' },
                      { title: 'A pagar', dataIndex: 'total', key: 'total', render: (v: string) => `$${Number(v).toFixed(2)}` },
                      { title: 'Recibido', dataIndex: 'payment_total', key: 'payment_total', render: (v: string) => `$${Number(v).toFixed(2)}` },
                    ]}
                  />
                ) : <Empty description="Sin pagos registrados" />,
              },
              {
                key: 'assignments',
                label: `Asignaciones (${orderDetail.buyOrderAssignments?.length ?? 0})`,
                children: (orderDetail.buyOrderAssignments?.length ?? 0) > 0 ? (
                  <Table
                    size="small"
                    rowKey="id"
                    pagination={false}
                    dataSource={orderDetail.buyOrderAssignments}
                    columns={[
                      {
                        title: 'Repartidor',
                        key: 'deliveryman',
                        render: (_: unknown, r: OrderAssignment) => r.deliverymanProfile?.full_name ?? `#${r.deliveryman_auth_id}`,
                      },
                      {
                        title: 'Estado',
                        dataIndex: 'assignment_status',
                        key: 'assignment_status',
                        render: (v: number) => <StatusTag map={ASSIGNMENT_STATUS} value={v} />,
                      },
                      { title: 'Razón cancelación', dataIndex: 'reason_cancellation', key: 'reason_cancellation', render: (v?: string) => v ?? '—' },
                      { title: 'Creada', dataIndex: 'created_at', key: 'created_at', render: (v?: string) => v ? dayjs(v).format('DD/MM/YYYY HH:mm') : '—' },
                    ]}
                  />
                ) : <Empty description="Sin historial de asignaciones" />,
              },
              {
                key: 'taxes',
                label: `Impuestos (${orderDetail.buyOrderTaxes?.length ?? 0})`,
                children: (orderDetail.buyOrderTaxes?.length ?? 0) > 0 ? (
                  <Table
                    size="small"
                    rowKey="id"
                    pagination={false}
                    dataSource={orderDetail.buyOrderTaxes}
                    columns={[
                      { title: 'Impuesto', dataIndex: 'tax_name', key: 'tax_name' },
                      { title: 'Tipo', dataIndex: 'tax_type', key: 'tax_type' },
                      { title: 'Base', dataIndex: 'taxable_base', key: 'taxable_base', render: (v: string) => `$${Number(v).toFixed(2)}` },
                      { title: 'Tasa', dataIndex: 'tax_rate', key: 'tax_rate' },
                      { title: 'Monto', dataIndex: 'amount', key: 'amount', render: (v: string) => `$${Number(v).toFixed(2)}` },
                    ]}
                  />
                ) : <Empty description="Sin desglose fiscal" />,
              },
              {
                key: 'tips',
                label: `Propinas (${orderDetail.buyOrderTips?.length ?? 0})`,
                children: (orderDetail.buyOrderTips?.length ?? 0) > 0 ? (
                  <Table
                    size="small"
                    rowKey="id"
                    pagination={false}
                    dataSource={orderDetail.buyOrderTips}
                    columns={[
                      { title: 'Repartidor', dataIndex: 'deliveryman_auth_id', key: 'deliveryman_auth_id', render: (v: number) => `#${v}` },
                      { title: 'Monto', dataIndex: 'amount', key: 'amount', render: (v: number) => `$${Number(v).toFixed(2)}` },
                      { title: 'Método', dataIndex: 'payment_method', key: 'payment_method' },
                      { title: 'Estado', dataIndex: 'status', key: 'status' },
                    ]}
                  />
                ) : <Empty description="Sin propinas" />,
              },
            ]}
          />
        )}
      </Drawer>

      {/* Change Status Drawer */}
      <Drawer title="Cambiar estado" open={!!statusDrawer} onClose={() => setStatusDrawer(null)} width={360}>
        <Form layout="vertical" onFinish={(values) => statusMutation.mutate({ id: statusDrawer!.id, status: values.status })}>
          <Form.Item label="Nuevo estado" name="status" rules={[{ required: true }]}>
            <Select options={STORE_STATUS_OPTIONS} />
          </Form.Item>
          <Form.Item label="Razón (opcional)" name="reason">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={statusMutation.isPending} block>
            Actualizar estado
          </Button>
        </Form>
      </Drawer>

      <Drawer title="Entrega fallida" open={failOrder !== null} onClose={() => setFailOrder(null)} width={360} destroyOnClose>
        <Form
          layout="vertical"
          initialValues={{ compensate: true }}
          onFinish={(v) => failMutation.mutate({ id: failOrder!, reason: v.reason, compensate: v.compensate })}
        >
          <Form.Item label="Motivo" name="reason" rules={[{ required: true, whitespace: true }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="compensate" valuePropName="checked" extra="Desmárcalo si la falla fue del repartidor.">
            <Checkbox>Pagar al repartidor el envío y lo que puso</Checkbox>
          </Form.Item>
          <Button danger type="primary" htmlType="submit" loading={failMutation.isPending} block>
            Confirmar
          </Button>
        </Form>
      </Drawer>

      {/* Assign Deliveryman Drawer */}
      <Drawer title="Asignar repartidor" open={!!assignDrawer} onClose={() => setAssignDrawer(null)} width={360}>
        <Form layout="vertical" onFinish={(values) => assignMutation.mutate({ id: assignDrawer!.id, dmId: values.deliveryman_auth_id })}>
          <Form.Item label="Repartidor" name="deliveryman_auth_id" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={dmList.map((dm) => ({
                value: dm.id,
                label: `${dm.full_name ?? `Repartidor #${dm.id}`} (${dm.phone ?? 'sin teléfono'})`,
              }))}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={assignMutation.isPending} block>
            Asignar
          </Button>
        </Form>
      </Drawer>
    </>
  );
}
