import { useState } from 'react';
import { Drawer, Descriptions, App, Input, Space, Tag, Modal, Form, Select, Button } from 'antd';
import { SearchOutlined, MobileOutlined, NotificationOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deliverymanDeviceTokensApi, deliverymenApi, DeviceToken } from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { StatusTag } from '@/components/common/StatusTag';
import { ACTIVE_STATUS } from '@/constants/enums';
import { useHasPermission } from '@/hooks/usePermission';

const PLATFORM_MAP: Record<string, { label: string; color: string }> = {
  android: { label: 'Android', color: '#00c853' },
  ios: { label: 'iOS', color: '#2979ff' },
  web: { label: 'Web', color: '#ff6d00' },
};

export default function DeliverymanDeviceTokensPage() {
  // Solo oculta las acciones: el servidor exige manage_deliverymen.
  const canManage = useHasPermission('manage_deliverymen');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const drawerWidth = useDrawerWidth(520);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [viewRecord, setViewRecord] = useState<DeviceToken | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  const [notifModal, setNotifModal] = useState(false);
  const [notifForm] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['deliveryman-device-tokens', page, pageSize, searchFilter],
    queryFn: () => deliverymanDeviceTokensApi.list({ page, 'per-page': pageSize, search: searchFilter || undefined }),
  });

  const { data: deliverymenData } = useQuery({
    queryKey: ['deliverymen-all'],
    queryFn: () => deliverymenApi.list({ 'per-page': 1000 }),
    enabled: notifModal,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deliverymanDeviceTokensApi.delete(id),
    onSuccess: () => { message.success('Token eliminado'); qc.invalidateQueries({ queryKey: ['deliveryman-device-tokens'] }); },
  });

  const sendNotifMutation = useMutation({
    mutationFn: (values: { deliveryman_auth_ids?: number[]; title: string; body: string }) =>
      deliverymanDeviceTokensApi.sendNotification(values),
    onSuccess: (res) => {
      const r = res.data.data;
      const parts: string[] = [];
      if (r.sent > 0) parts.push(`${r.sent} enviados`);
      if (r.failed > 0) parts.push(`${r.failed} fallidos`);
      if (r.deactivated > 0) parts.push(`${r.deactivated} tokens desactivados`);
      message.success(`Notificación enviada: ${parts.join(', ') || 'sin resultados'}`);
      setNotifModal(false);
      notifForm.resetFields();
    },
    onError: () => message.error('Error al enviar la notificación'),
  });

  const tokens = (data?.data?.data?.items ?? []) as DeviceToken[];
  const pagination = data?.data?.data?.pagination;

  const deliverymen = (deliverymenData?.data?.data?.items ?? []) as { id: number; full_name?: string }[];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Repartidor',
      dataIndex: 'full_name',
      key: 'full_name',
      ellipsis: true,
      render: (v: string) => v || '—',
    },
    {
      title: 'Token',
      dataIndex: 'token',
      key: 'token',
      ellipsis: true,
      width: 280,
    },
    {
      title: 'Plataforma',
      dataIndex: 'platform',
      key: 'platform',
      render: (v: string) => {
        const p = PLATFORM_MAP[v];
        return p ? <Tag color={p.color} icon={<MobileOutlined />}>{p.label}</Tag> : (v || '—');
      },
      responsive: ['sm'] as ('sm')[],
    },
    {
      title: 'Activo',
      dataIndex: 'active',
      key: 'active',
      render: (v: number) => <StatusTag map={ACTIVE_STATUS} value={v} />,
    },
    {
      title: 'Creado',
      dataIndex: 'created_at',
      key: 'created_at',
      responsive: ['md'] as ('md')[],
    },
  ];

  return (
    <>
      <ResourceTable
        exportPath="/v1/deliveryman-device-tokens/export"
        exportParams={{ search: searchFilter || undefined }}
        title="Tokens de Dispositivos"
        dataSource={tokens}
        columns={columns}
        loading={isLoading}
        onCreate={canManage ? () => setNotifModal(true) : undefined}
        createLabel="Enviar Notificación"
        createIcon={<NotificationOutlined />}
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
        onView={(r) => setViewRecord(r)}
        onDelete={canManage ? (id) => deleteMutation.mutate(id) : undefined}
        extra={
          <Space>
            <Input
              placeholder="Buscar por nombre o token"
              prefix={<SearchOutlined />}
              style={{ width: 220 }}
              value={searchFilter}
              onChange={(e) => { setSearchFilter(e.target.value); setPage(1); }}
              allowClear
              size="small"
            />
          </Space>
        }
      />

      <Drawer title={`Token #${viewRecord?.id}`} open={!!viewRecord} onClose={() => setViewRecord(null)} width={drawerWidth}>
        {viewRecord && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="ID">{viewRecord.id}</Descriptions.Item>
            <Descriptions.Item label="Repartidor">{viewRecord.full_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Token FCM" contentStyle={{ wordBreak: 'break-all' }}>{viewRecord.token}</Descriptions.Item>
            <Descriptions.Item label="Plataforma">
              {viewRecord.platform ? (PLATFORM_MAP[viewRecord.platform]?.label ?? viewRecord.platform) : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="ID Dispositivo">{viewRecord.device_id || '—'}</Descriptions.Item>
            <Descriptions.Item label="Versión App">{viewRecord.app_version || '—'}</Descriptions.Item>
            <Descriptions.Item label="Última actividad">{viewRecord.last_seen_at || '—'}</Descriptions.Item>
            <Descriptions.Item label="Activo">
              <StatusTag map={ACTIVE_STATUS} value={viewRecord.active} />
            </Descriptions.Item>
            <Descriptions.Item label="Creado">{viewRecord.created_at || '—'}</Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>

      <Modal
        title="Enviar Notificación Push"
        open={notifModal}
        onCancel={() => setNotifModal(false)}
        footer={null}
        width={520}
      >
        <Form
          form={notifForm}
          layout="vertical"
          onFinish={(values) => {
            const payload: { deliveryman_auth_ids?: number[]; title: string; body: string } = {
              title: values.title,
              body: values.body,
            };
            if (values.deliveryman_auth_ids && values.deliveryman_auth_ids.length > 0) {
              payload.deliveryman_auth_ids = values.deliveryman_auth_ids;
            }
            sendNotifMutation.mutate(payload);
          }}
        >
          <Form.Item name="deliveryman_auth_ids" label="Repartidores (opcional)">
            <Select
              mode="multiple"
              placeholder="Seleccionar repartidores (vacío = todos)"
              showSearch
              filterOption={(input, option) =>
                (option?.label as string ?? '').toLowerCase().includes(input.toLowerCase())
              }
              options={deliverymen.map((dm) => ({
                value: dm.id,
                label: dm.full_name || `#${dm.id}`,
              }))}
              allowClear
            />
          </Form.Item>
          <Form.Item name="title" label="Título" rules={[{ required: true, message: 'El título es requerido' }]}>
            <Input placeholder="Ej: Nueva promoción" />
          </Form.Item>
          <Form.Item name="body" label="Mensaje" rules={[{ required: true, message: 'El mensaje es requerido' }]}>
            <Input.TextArea rows={3} placeholder="Ej: Aprovecha nuestra oferta especial..." />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={sendNotifMutation.isPending} block>
            Enviar Notificación
          </Button>
        </Form>
      </Modal>
    </>
  );
}
