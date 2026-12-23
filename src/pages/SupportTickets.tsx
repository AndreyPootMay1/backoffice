import { useState } from 'react';
import {
  Drawer, Form, Input, Button, List, Typography, Space, App, Grid, Descriptions, Select,
} from 'antd';
import { SendOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supportApi } from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { StatusTag } from '@/components/common/StatusTag';
import {
  TICKET_STATUS, TICKET_PRIORITY, TICKET_CATEGORY, TICKET_USER_TYPE,
} from '@/constants/enums';
import { useHasPermission } from '@/hooks/usePermission';

const { Text } = Typography;
const { useBreakpoint } = Grid;

// SupportTicketMessages::SENDER_ADMIN (app/models/SupportTicketMessages.php)
// — el backend guarda sender_type como entero, no string. La comparación
// contra 'admin' nunca coincidía, así que las respuestas del propio admin
// se veían con el estilo de "Usuario". Ver
// docs/DATABASE_WIDE_AUDIT.md hallazgo #18.
const SENDER_ADMIN = 3;

interface Message {
  id: number;
  message: string;
  sender_type: number;
  created_at: string;
}

interface Ticket {
  id: number;
  subject?: string;
  status?: number;
  priority?: number;
  category?: number;
  user_type?: number;
  created_at?: string;
  active?: number;
  supportTicketMessages?: Message[];
}

export default function SupportTicketsPage() {
  // Solo oculta las acciones: el servidor exige reply_support_tickets.
  const canReply = useHasPermission('reply_support_tickets');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const drawerWidth = useDrawerWidth(560);

  const [page, setPage]           = useState(1);
  const [pageSize, setPageSize]   = useState(20);
  const [viewTicket, setViewTicket] = useState<Ticket | null>(null);
  const [msgForm] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['support-tickets', page, pageSize],
    queryFn: () => supportApi.list({ page, 'per-page': pageSize }),
  });

  const { data: ticketDetail } = useQuery({
    queryKey: ['ticket-detail', viewTicket?.id],
    queryFn: () => supportApi.view(viewTicket!.id),
    enabled: !!viewTicket,
  });

  const sendMutation = useMutation({
    mutationFn: ({ id, msg }: { id: number; msg: string }) =>
      supportApi.sendMessage(id, msg),
    onSuccess: () => {
      message.success('Mensaje enviado');
      msgForm.resetFields();
      qc.invalidateQueries({ queryKey: ['ticket-detail', viewTicket?.id] });
    },
    onError: () => message.error('Error al enviar'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: number }) =>
      supportApi.updateStatus(id, status),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['ticket-detail', viewTicket?.id] });
      qc.invalidateQueries({ queryKey: ['support-tickets'] });
    },
    onError: () => message.error('Error al actualizar el estado'),
  });

  const tickets    = (data?.data?.data?.items ?? []) as Ticket[];
  const pagination = data?.data?.data?.pagination;
  const detail     = (ticketDetail?.data?.data ?? viewTicket) as Ticket;

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    { title: 'Asunto', dataIndex: 'subject', key: 'subject', ellipsis: true },
    {
      title: 'Estado',
      dataIndex: 'status',
      key: 'status',
      render: (v: number) => <StatusTag map={TICKET_STATUS} value={v} />,
    },
    {
      title: 'Prioridad',
      dataIndex: 'priority',
      key: 'priority',
      render: (v: number) => <StatusTag map={TICKET_PRIORITY} value={v} />,
      responsive: ['md'] as ('md')[],
    },
    {
      title: 'Categoría',
      dataIndex: 'category',
      key: 'category',
      render: (v: number) => TICKET_CATEGORY[v] ?? '—',
      responsive: ['lg'] as ('lg')[],
    },
    {
      title: 'Usuario',
      dataIndex: 'user_type',
      key: 'user_type',
      render: (v: number) => TICKET_USER_TYPE[v] ?? '—',
      responsive: ['sm'] as ('sm')[],
    },
    {
      title: 'Fecha',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 130,
      responsive: ['lg'] as ('lg')[],
    },
  ];

  const messages = detail?.supportTicketMessages ?? [];

  return (
    <>
      <ResourceTable
        exportPath="/v1/support-tickets/export"
        title="Tickets de soporte"
        dataSource={tickets}
        columns={columns}
        loading={isLoading}
        pagination={
          pagination
            ? {
                current: pagination.currentPage,
                pageSize: pagination.pageSize,
                total: pagination.totalCount,
                onChange: (p, s) => { setPage(p); setPageSize(s); },
              }
            : undefined
        }
        onView={(r) => setViewTicket(r)}
      />

      <Drawer
        title={`Ticket #${viewTicket?.id} — ${viewTicket?.subject ?? ''}`}
        open={!!viewTicket}
        onClose={() => setViewTicket(null)}
        width={drawerWidth}
      >
        {detail && (
          <>
            <Descriptions column={isMobile ? 1 : 2} size="small" bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Estado">
                <Select
                  size="small"
                  disabled={!canReply}
                  style={{ minWidth: 150 }}
                  value={detail.status}
                  loading={statusMutation.isPending}
                  onChange={(status) => statusMutation.mutate({ id: detail.id, status })}
                  options={Object.entries(TICKET_STATUS).map(([value, def]) => ({
                    value: Number(value),
                    label: def.label,
                  }))}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Prioridad">
                <StatusTag map={TICKET_PRIORITY} value={detail.priority} />
              </Descriptions.Item>
              <Descriptions.Item label="Categoría">
                {TICKET_CATEGORY[detail.category ?? 0] ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Usuario">
                {TICKET_USER_TYPE[detail.user_type ?? 0] ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Fecha" span={2}>
                {detail.created_at ?? '—'}
              </Descriptions.Item>
            </Descriptions>

            <List
              dataSource={messages}
              renderItem={(m: Message) => (
                <List.Item
                  style={{
                    flexDirection: 'column',
                    alignItems: m.sender_type === SENDER_ADMIN ? 'flex-end' : 'flex-start',
                    padding: '8px 0',
                    border: 'none',
                  }}
                >
                  <Space direction="vertical" size={2} align={m.sender_type === SENDER_ADMIN ? 'end' : 'start'}>
                    <Text
                      strong
                      style={{ color: m.sender_type === SENDER_ADMIN ? '#ec4899' : '#555', fontSize: 12 }}
                    >
                      {m.sender_type === SENDER_ADMIN ? 'Admin' : 'Usuario'}
                    </Text>
                    <div
                      style={{
                        background: m.sender_type === SENDER_ADMIN ? '#e6f4ff' : '#f5f5f5',
                        borderRadius: 8,
                        padding: '6px 12px',
                        maxWidth: '80%',
                      }}
                    >
                      <Text>{m.message}</Text>
                    </div>
                    <Text type="secondary" style={{ fontSize: 11 }}>{m.created_at}</Text>
                  </Space>
                </List.Item>
              )}
              style={{
                maxHeight: 320,
                overflowY: 'auto',
                marginBottom: 16,
                border: '1px solid #f0f0f0',
                borderRadius: 8,
                padding: '4px 8px',
              }}
            />

            {canReply && (
              <Form form={msgForm} onFinish={(v) => sendMutation.mutate({ id: viewTicket!.id, msg: v.message })}>
                <Form.Item name="message" rules={[{ required: true }]} style={{ marginBottom: 8 }}>
                  <Input.TextArea rows={3} placeholder="Escribe tu respuesta..." />
                </Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<SendOutlined />}
                  loading={sendMutation.isPending}
                  block
                >
                  Enviar mensaje
                </Button>
              </Form>
            )}
          </>
        )}
      </Drawer>
    </>
  );
}
