import { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, Col, Descriptions, Row, Space, Spin, Table, Tag, Typography } from 'antd';
import { ArrowLeftOutlined, ReloadOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import dayjs from 'dayjs';
import { ordersApi, type OrderTracking } from '@/api/orders';
import { useSocket } from '@/hooks/useSocket';

const { Title, Text } = Typography;

const CONNECTION: Record<number, string> = { 0: 'Desconectado', 1: 'En línea', 2: 'Ocupado' };

// Eventos del relay que cambian el estado de un pedido. Llegan con el prefijo
// `global:` porque el backoffice solo está en la room `backoffice`.
const ORDER_EVENTS = [
  'order-assigned-to-deliveryman', 'order-reassigned-to-deliveryman', 'order-accepted-by-deliveryman',
  'order-assignment-accepted', 'order-assignment-declined', 'order-in-preparation', 'order-ready-for-pickup',
  'order-picked-up-by-deliveryman', 'order-on-the-way', 'order-delivered-to-customer',
  'order-cancelled-by-customer', 'order-cancelled-by-store', 'order-no-deliveryman',
];

const dot = (color: string) =>
  L.divIcon({
    className: '',
    html: `<div style="width:16px;height:16px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 0 4px rgba(0,0,0,.5)"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

const fmt = (v: string | null | undefined) => (v ? dayjs(v).format('DD/MM HH:mm:ss') : '—');
const money = (n: number) => `$${Number(n || 0).toFixed(2)}`;

export default function OrderTrackingPage() {
  const { id } = useParams();
  const orderId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const socket = useSocket();

  const { data, isLoading, error, dataUpdatedAt, refetch, isFetching } = useQuery({
    queryKey: ['order-tracking', orderId],
    queryFn: async () => (await ordersApi.tracking(orderId)).data.data,
    enabled: Number.isFinite(orderId),
    refetchInterval: 60_000,
  });

  // Cualquier evento del pedido vuelve a consultar el seguimiento.
  useEffect(() => {
    if (!socket) return undefined;
    const handler = (payload: { buy_order_id?: number | string } | undefined) => {
      if (payload && String(payload.buy_order_id) === String(orderId)) {
        queryClient.invalidateQueries({ queryKey: ['order-tracking', orderId] });
      }
    };
    ORDER_EVENTS.forEach((ev) => socket.on(`global:${ev}`, handler));
    return () => {
      ORDER_EVENTS.forEach((ev) => socket.off(`global:${ev}`, handler));
    };
  }, [socket, orderId, queryClient]);

  const mapEl = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ markers: Record<string, L.Marker>; trail: L.Polyline | null; dots: L.CircleMarker[]; fitted: boolean }>({
    markers: {}, trail: null, dots: [], fitted: false,
  });

  // El mapa se crea una vez que hay datos (el contenedor ya está en el DOM).
  useEffect(() => {
    if (!data || !mapEl.current || map.current) return undefined;
    map.current = L.map(mapEl.current).setView([20.97, -89.62], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© OpenStreetMap',
    }).addTo(map.current);
    return undefined;
  }, [data]);

  useEffect(() => () => {
    map.current?.remove();
    map.current = null;
    layers.current = { markers: {}, trail: null, dots: [], fitted: false };
  }, []);

  // Marcadores: tienda, cliente y repartidor; recorrido del repartidor.
  useEffect(() => {
    const m = map.current;
    if (!data || !m) return;
    const l = layers.current;
    const bounds: [number, number][] = [];

    const place = (key: string, lat: number | null | undefined, lng: number | null | undefined, color: string, label: string) => {
      if (lat == null || lng == null) {
        if (l.markers[key]) { m.removeLayer(l.markers[key]); delete l.markers[key]; }
        return;
      }
      if (!l.markers[key]) l.markers[key] = L.marker([lat, lng], { icon: dot(color) }).addTo(m);
      l.markers[key].setLatLng([lat, lng]).bindPopup(label);
      bounds.push([lat, lng]);
    };

    place('store', data.store?.lat, data.store?.lng, '#2563eb', `Tienda: ${data.store?.name ?? ''}`);
    place('customer', data.customer.lat, data.customer.lng, '#dc2626', `Cliente: ${data.customer.name}`);
    place('deliveryman', data.deliveryman?.lat, data.deliveryman?.lng, '#10b981', `Repartidor: ${data.deliveryman?.name ?? ''}`);

    if (l.trail) { m.removeLayer(l.trail); l.trail = null; }
    l.dots.forEach((dot) => m.removeLayer(dot));
    l.dots = [];
    const trail = data.deliveryman?.trail ?? [];
    trail.forEach((t, i) => {
      l.dots.push(
        L.circleMarker([t.lat, t.lng], { radius: 4, color: '#047857', weight: 1, fillColor: '#34d399', fillOpacity: 0.9 })
          .bindTooltip(`#${i + 1} · ${t.at}`)
          .addTo(m),
      );
    });
    if (trail.length > 1) {
      l.trail = L.polyline(trail.map((t) => [t.lat, t.lng] as [number, number]), { color: '#10b981', weight: 3, opacity: 0.7 }).addTo(m);
    }
    if (bounds.length && !l.fitted) {
      m.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
      l.fitted = true;
    }
  }, [data]);

  if (isLoading) return <Spin style={{ display: 'block', margin: '80px auto' }} />;
  if (error || !data) return <Alert type="error" message="No se pudo cargar el seguimiento del pedido" />;

  const d: OrderTracking = data;
  const dm = d.deliveryman;

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>Volver</Button>
          <Title level={4} style={{ margin: 0 }}>Pedido #{d.order.folio}</Title>
          <Tag color={d.order.is_final ? 'default' : 'green'}>{d.order.delivery_status_label}</Tag>
          <Tag>{d.order.store_status_label}</Tag>
          <Tag color={d.order.schedule.is_scheduled ? 'orange' : 'default'}>{d.order.schedule.label}</Tag>
        </Space>
        <Space>
          <Tag color={socket?.connected ? 'green' : 'default'}>{socket?.connected ? 'En vivo' : 'Se actualiza cada minuto'}</Tag>
          <Text type="secondary">Actualizado {dayjs(dataUpdatedAt).format('HH:mm:ss')}</Text>
          <Button icon={<ReloadOutlined />} loading={isFetching} onClick={() => refetch()}>Refrescar</Button>
        </Space>
      </Space>

      <Row gutter={[12, 12]}>
        <Col xs={24} xl={16}>
          <Card size="small" title="Mapa" extra={<Text type="secondary">Tienda (azul) · Cliente (rojo) · Repartidor (verde)</Text>}>
            <div ref={mapEl} style={{ height: 460, borderRadius: 4 }} />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card size="small" title="Repartidor" style={{ marginBottom: 12 }}>
            {dm ? (
              <Descriptions column={1} size="small">
                <Descriptions.Item label="Nombre">{dm.name}</Descriptions.Item>
                <Descriptions.Item label="Estado">{CONNECTION[dm.connection_status] ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Teléfono">{dm.phone || '—'}</Descriptions.Item>
                <Descriptions.Item label="Vehículo">{dm.vehicle || '—'}</Descriptions.Item>
                <Descriptions.Item label="Última ubicación">{fmt(dm.recorded_at)}</Descriptions.Item>
              </Descriptions>
            ) : (
              <Text type="secondary">Aún sin repartidor asignado.</Text>
            )}
          </Card>
          <Card size="small" title="Pedido">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Para cuándo">{d.order.schedule.label}</Descriptions.Item>
              {d.order.schedule.is_scheduled ? (
                <>
                  <Descriptions.Item label="Se busca repartidor desde">{fmt(d.order.schedule.search_opens_at)}</Descriptions.Item>
                  <Descriptions.Item label="Búsqueda iniciada">{fmt(d.order.schedule.search_started_at)}</Descriptions.Item>
                </>
              ) : null}
              <Descriptions.Item label="Pago">{d.order.payment_method || '—'}</Descriptions.Item>
              <Descriptions.Item label="Envío">{money(d.order.delivery_fee)}</Descriptions.Item>
              <Descriptions.Item label="Total">{money(d.order.total_amount)}</Descriptions.Item>
              <Descriptions.Item label="Creado">{fmt(d.order.created_at)}</Descriptions.Item>
              <Descriptions.Item label="Asignado">{fmt(d.order.assigned_at)}</Descriptions.Item>
              <Descriptions.Item label="Aceptado">{fmt(d.order.accepted_at)}</Descriptions.Item>
              <Descriptions.Item label="Recogido">{fmt(d.order.picked_up_at)}</Descriptions.Item>
              <Descriptions.Item label="Entregado">{fmt(d.order.delivered_at)}</Descriptions.Item>
              {d.order.notes ? <Descriptions.Item label="Notas">{d.order.notes}</Descriptions.Item> : null}
              {d.order.cancellation_reason ? <Descriptions.Item label="Cancelación">{d.order.cancellation_reason}</Descriptions.Item> : null}
            </Descriptions>
          </Card>
        </Col>
      </Row>

      <Card size="small" title={`Recorrido del repartidor (${dm?.trail.length ?? 0} puntos desde que aceptó)`}>
        <Table
          size="small"
          rowKey={(r) => r.n}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          locale={{ emptyText: 'Sin puntos registrados desde que aceptó el pedido.' }}
          dataSource={(dm?.trail ?? []).map((t, i) => ({ ...t, n: i + 1 }))}
          columns={[
            { title: '#', dataIndex: 'n', width: 70 },
            { title: 'Hora', dataIndex: 'at', width: 190, render: (v: string) => fmt(v) },
            {
              title: 'Ubicación',
              render: (_, t) => (
                <a href={`https://www.google.com/maps?q=${t.lat},${t.lng}`} target="_blank" rel="noopener noreferrer">
                  {t.lat.toFixed(6)}, {t.lng.toFixed(6)}
                </a>
              ),
            },
          ]}
        />
      </Card>

      <Row gutter={[12, 12]}>
        <Col xs={24} md={12}>
          <Card size="small" title="Tienda">
            {d.store ? (
              <Descriptions column={1} size="small">
                <Descriptions.Item label="Nombre">{d.store.name}</Descriptions.Item>
                <Descriptions.Item label="Dirección">{d.store.address || '—'}</Descriptions.Item>
                <Descriptions.Item label="Teléfono">{d.store.phone || '—'}</Descriptions.Item>
              </Descriptions>
            ) : '—'}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card size="small" title="Cliente">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Nombre">{d.customer.name || '—'}</Descriptions.Item>
              <Descriptions.Item label="Teléfono">{d.customer.phone || '—'}</Descriptions.Item>
              <Descriptions.Item label="Dirección">{d.customer.address || '—'}</Descriptions.Item>
              <Descriptions.Item label="Indicaciones">{d.customer.notes || '—'}</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>

      <Row gutter={[12, 12]}>
        <Col xs={24} md={12}>
          <Card size="small" title="Productos">
            <Table
              size="small"
              pagination={false}
              rowKey={(_, i) => String(i)}
              dataSource={d.items}
              locale={{ emptyText: 'Pedido manual o sin productos' }}
              columns={[
                { title: 'Cant.', dataIndex: 'quantity', width: 60 },
                { title: 'Producto', dataIndex: 'name' },
                { title: 'Total', dataIndex: 'total', render: (v: number) => money(v), align: 'right' },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card size="small" title="Historia">
            <Table
              size="small"
              pagination={false}
              rowKey={(_, i) => String(i)}
              dataSource={d.history}
              locale={{ emptyText: 'Sin movimientos' }}
              columns={[
                { title: 'Fecha', dataIndex: 'at', width: 150, render: (v: string) => fmt(v) },
                { title: 'Detalle', dataIndex: 'description', render: (v: string, r) => v || `Estado ${r.status}` },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </Space>
  );
}
