import { useState } from 'react';
import {
  Tabs, Table, Select, App, Tag, Space, Card, Button, Modal, Form, Input,
} from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deliveryIssuesApi, deliveryContactLogsApi } from '@/api/deliveryOperations';
import { useHasPermission } from '@/hooks/usePermission';

const ISSUE_TYPE: Record<string, string> = {
  customer_not_available: 'Cliente no disponible',
  wrong_address: 'Dirección incorrecta',
  customer_rejected: 'Rechazado por el cliente',
  damaged_product: 'Producto dañado',
  missing_product: 'Producto faltante',
  traffic_delay: 'Tráfico',
  vehicle_breakdown: 'Falla del vehículo',
  weather_conditions: 'Condiciones climáticas',
  store_delay: 'Retraso del comercio',
  other: 'Otro',
};

const RESOLUTION_STATUS: Record<string, { label: string; color: string }> = {
  pending:       { label: 'Pendiente',     color: 'default' },
  investigating: { label: 'Investigando',  color: 'blue'    },
  resolved:      { label: 'Resuelto',      color: 'green'   },
  escalated:     { label: 'Escalado',      color: 'orange'  },
  closed:        { label: 'Cerrado',       color: 'default' },
};

const CONTACT_TYPE: Record<string, string> = {
  call_customer: 'Llamada al cliente',
  call_store: 'Llamada al comercio',
  sms_customer: 'SMS al cliente',
  whatsapp_customer: 'WhatsApp al cliente',
  in_app_chat: 'Chat en la app',
};

const CONTACT_RESULT: Record<string, { label: string; color: string }> = {
  answered:     { label: 'Contestó',        color: 'green'   },
  no_answer:    { label: 'No contestó',     color: 'default' },
  busy:         { label: 'Ocupado',         color: 'orange'  },
  voicemail:    { label: 'Buzón',           color: 'default' },
  message_sent: { label: 'Mensaje enviado', color: 'blue'    },
  failed:       { label: 'Fallido',         color: 'red'     },
};

interface Issue {
  id: number;
  buy_order_id: number;
  buy_order_folio?: string;
  deliveryman_name?: string;
  issue_type: string;
  description: string;
  resolution_status: string;
  resolution_notes?: string;
  delay_minutes?: number;
  evidence_url?: string;
  created_at?: string;
}

interface ContactLog {
  id: number;
  buy_order_folio?: string;
  deliveryman_name?: string;
  contact_type: string;
  contact_target: string;
  contact_result: string;
  duration_seconds?: number;
  notes?: string;
  created_at?: string;
}

function IssuesTab() {
  // Solo oculta las acciones: el servidor exige manage_orders.
  const canManage = useHasPermission('manage_orders');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>();
  const [resolving, setResolving] = useState<Issue | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['delivery-issues', statusFilter],
    queryFn: () => deliveryIssuesApi.list({
      'per-page': 50,
      ...(statusFilter ? { resolution_status: statusFilter } : {}),
    }),
  });

  const resolveMutation = useMutation({
    mutationFn: (v: { resolution_status: string; resolution_notes?: string }) =>
      deliveryIssuesApi.resolve(resolving!.id, v.resolution_status, v.resolution_notes),
    onSuccess: () => {
      message.success('Incidencia actualizada');
      qc.invalidateQueries({ queryKey: ['delivery-issues'] });
      setResolving(null);
      form.resetFields();
    },
    onError: () => message.error('Error al actualizar la incidencia'),
  });

  const list = (data?.data?.data?.items ?? []) as Issue[];

  const columns = [
    { title: 'Pedido', dataIndex: 'buy_order_folio', key: 'folio', render: (v?: string, r?: Issue) => v ?? `#${r?.buy_order_id}` },
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'dm', render: (v?: string) => v ?? '—' },
    { title: 'Tipo', dataIndex: 'issue_type', key: 'type', render: (v: string) => ISSUE_TYPE[v] ?? v },
    { title: 'Descripción', dataIndex: 'description', key: 'description', ellipsis: true },
    { title: 'Retraso (min)', dataIndex: 'delay_minutes', key: 'delay', width: 100, render: (v?: number) => v ?? '—' },
    {
      title: 'Estado',
      dataIndex: 'resolution_status',
      key: 'status',
      render: (v: string) => <Tag color={RESOLUTION_STATUS[v]?.color ?? 'default'}>{RESOLUTION_STATUS[v]?.label ?? v}</Tag>,
    },
    { title: 'Fecha', dataIndex: 'created_at', key: 'created_at', width: 150 },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: Issue) => (
        <Button
          size="small"
          icon={<CheckOutlined />}
          onClick={() => { setResolving(r); form.setFieldsValue({ resolution_status: r.resolution_status, resolution_notes: r.resolution_notes }); }}
        >
          Gestionar
        </Button>
      ),
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Select
          placeholder="Estado de resolución"
          allowClear
          style={{ width: 200 }}
          options={Object.entries(RESOLUTION_STATUS).map(([value, d]) => ({ value, label: d.label }))}
          value={statusFilter}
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} incidencias` }}
        />
      </Card>

      <Modal
        title={`Incidencia — Pedido ${resolving?.buy_order_folio ?? `#${resolving?.buy_order_id}`}`}
        open={!!resolving}
        onCancel={() => setResolving(null)}
        footer={null}
        destroyOnHidden
      >
        {resolving?.evidence_url && (
          <div style={{ marginBottom: 12 }}>
            <a href={resolving.evidence_url} target="_blank" rel="noreferrer">Ver evidencia</a>
          </div>
        )}
        <Form form={form} layout="vertical" onFinish={(v) => resolveMutation.mutate(v)}>
          <Form.Item label="Estado de resolución" name="resolution_status" rules={[{ required: true }]}>
            <Select options={Object.entries(RESOLUTION_STATUS).map(([value, d]) => ({ value, label: d.label }))} />
          </Form.Item>
          <Form.Item label="Notas de resolución" name="resolution_notes">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={resolveMutation.isPending} block>
            Guardar
          </Button>
        </Form>
      </Modal>
    </>
  );
}

function ContactLogsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['delivery-contact-logs'],
    queryFn: () => deliveryContactLogsApi.list({ 'per-page': 50 }),
  });

  const list = (data?.data?.data?.items ?? []) as ContactLog[];

  const columns = [
    { title: 'Pedido', dataIndex: 'buy_order_folio', key: 'folio', render: (v?: string) => v ?? '—' },
    { title: 'Repartidor', dataIndex: 'deliveryman_name', key: 'dm', render: (v?: string) => v ?? '—' },
    { title: 'Tipo', dataIndex: 'contact_type', key: 'type', render: (v: string) => CONTACT_TYPE[v] ?? v },
    { title: 'Destino', dataIndex: 'contact_target', key: 'target' },
    {
      title: 'Resultado',
      dataIndex: 'contact_result',
      key: 'result',
      render: (v: string) => <Tag color={CONTACT_RESULT[v]?.color ?? 'default'}>{CONTACT_RESULT[v]?.label ?? v}</Tag>,
    },
    { title: 'Duración (s)', dataIndex: 'duration_seconds', key: 'duration', width: 100, render: (v?: number) => v ?? '—' },
    { title: 'Notas', dataIndex: 'notes', key: 'notes', ellipsis: true },
    { title: 'Fecha', dataIndex: 'created_at', key: 'created_at', width: 150 },
  ];

  return (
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
  );
}

export default function DeliveryOperationsPage() {
  const items = [
    { key: 'issues',   label: 'Incidencias', children: <IssuesTab /> },
    { key: 'contacts', label: 'Contacto',    children: <ContactLogsTab /> },
  ];

  return <Tabs items={items} />;
}
