import { useState } from 'react';
import {
  Drawer, Descriptions, Statistic, Row, Col, Card, App, Button, Modal, Form, InputNumber,
  Input, Select, Divider, Space, Popconfirm, Tabs, Empty, Tag, Switch, Alert,
} from 'antd';
import { SearchOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deliverymenApi, deliverymanWalletPaymentsApi } from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { StatusTag } from '@/components/common/StatusTag';
import { ACTIVE_STATUS, CONNECTION_STATUS } from '@/constants/enums';
import { useHasPermission } from '@/hooks/usePermission';

interface Deliveryman {
  id: number;
  email?: string;
  username?: string;
  full_name?: string;
  phone_number?: string;
  folio?: string;
  active?: number;
  connection_status?: number;
  balance?: number | null;
  created_at?: string;
}

interface DeliverymanDocument {
  id: number;
  document_type: string;
  verification_status: string;
  rejection_reason?: string;
  expiration_date?: string;
  is_expired: number;
  file_url?: string;
}

interface DeliverymanVehicle {
  id: number;
  vehicle_type: string;
  brand?: string;
  model?: string;
  license_plate?: string;
  verification_status: string;
  is_primary: number;
  photo_front_url?: string;
  photo_side_url?: string;
  photo_back_url?: string;
}

interface DeliverymanProfile {
  id: number;
  documents_verified: number;
  vehicle_verified: number;
  has_terminal: number;
  has_large_backpack: number;
  backpack_size?: 'small' | 'medium' | 'large' | null;
}

interface DeliverymanDetail extends Deliveryman {
  deliverymanProfile?: DeliverymanProfile;
  deliverymanDocuments?: DeliverymanDocument[];
  deliverymanVehicles?: DeliverymanVehicle[];
  requirements?: { key: string; label: string; state: string; detail: string }[];
}

const VERIFICATION_TAG: Record<string, { label: string; color: string }> = {
  pending:       { label: 'Pendiente',   color: 'default' },
  under_review:  { label: 'En revisión', color: 'orange'  },
  approved:      { label: 'Aprobado',    color: 'green'   },
  rejected:      { label: 'Rechazado',   color: 'red'     },
};

export default function DeliverymenPage() {
  // Solo oculta las acciones: el servidor exige manage_deliverymen.
  const canManage = useHasPermission('manage_deliverymen');
  // Pago en wallet: el servidor exige manage_wallet_payments.
  const canPayWallet = useHasPermission('manage_wallet_payments');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const drawerWidth = useDrawerWidth(520);

  const [page, setPage]             = useState(1);
  const [pageSize, setPageSize]     = useState(20);
  const [viewRecord, setViewRecord] = useState<Deliveryman | null>(null);
  const [paymentModal, setPaymentModal] = useState(false);
  const [paymentForm] = Form.useForm();
  const [searchFilter, setSearchFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['deliverymen', page, pageSize, searchFilter],
    queryFn: () => deliverymenApi.list({ page, 'per-page': pageSize, full_name: searchFilter || undefined }),
  });

  const inactivateMutation = useMutation({
    mutationFn: (id: number) => deliverymenApi.inactivate(id),
    onSuccess: () => { message.success('Inactivado'); qc.invalidateQueries({ queryKey: ['deliverymen'] }); },
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: number) => deliverymenApi.reactivate(id),
    onSuccess: () => { message.success('Reactivado'); qc.invalidateQueries({ queryKey: ['deliverymen'] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deliverymenApi.delete(id),
    onSuccess: () => { message.success('Eliminado'); qc.invalidateQueries({ queryKey: ['deliverymen'] }); },
  });

  const forceLogoutMutation = useMutation({
    mutationFn: (id: number) => deliverymenApi.forceLogout(id),
    onSuccess: () => { message.success('Sesión cerrada en todos sus dispositivos'); qc.invalidateQueries({ queryKey: ['deliverymen'] }); },
    onError: () => message.error('Error al cerrar la sesión'),
  });

  const payMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) => deliverymanWalletPaymentsApi.create(values),
    onSuccess: () => {
      message.success('Pago registrado');
      qc.invalidateQueries({ queryKey: ['deliverymen'] });
      setPaymentModal(false);
      paymentForm.resetFields();
    },
    onError: () => message.error('Error al registrar el pago'),
  });

  const { data: detailRes } = useQuery({
    queryKey: ['deliveryman-detail', viewRecord?.id],
    queryFn: () => deliverymenApi.view(viewRecord!.id),
    enabled: !!viewRecord,
  });

  const [rejectDoc, setRejectDoc] = useState<DeliverymanDocument | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const verifyDocMutation = useMutation({
    mutationFn: ({ id, status, reason }: { id: number; status: string; reason?: string }) => deliverymenApi.verifyDocument(id, status, reason),
    onSuccess: () => { message.success('Documento actualizado'); setRejectDoc(null); setRejectReason(''); qc.invalidateQueries({ queryKey: ['deliveryman-detail'] }); },
    onError: () => message.error('Error al actualizar el documento'),
  });

  const verifyVehicleMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => deliverymenApi.verifyVehicle(id, status),
    onSuccess: () => { message.success('Vehículo actualizado'); qc.invalidateQueries({ queryKey: ['deliveryman-detail'] }); },
    onError: () => message.error('Error al actualizar el vehículo'),
  });

  const flagsMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Record<string, unknown> }) => deliverymenApi.updateProfile(id, data),
    onSuccess: () => { message.success('Perfil actualizado'); qc.invalidateQueries({ queryKey: ['deliveryman-detail'] }); },
    onError: () => message.error('Error al actualizar el perfil'),
  });

  const deliverymen = (data?.data?.data?.items ?? []) as Deliveryman[];
  const pagination  = data?.data?.data?.pagination;
  const detail      = (detailRes?.data?.data ?? viewRecord) as DeliverymanDetail | null;
  const profile     = detail?.deliverymanProfile;

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Nombre',
      dataIndex: 'full_name',
      key: 'full_name',
      ellipsis: true,
      render: (v: string) => v || '—',
    },
    {
      title: 'Teléfono',
      dataIndex: 'phone_number',
      key: 'phone_number',
      responsive: ['sm'] as ('sm')[],
    },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      render: (v: number) => <StatusTag map={ACTIVE_STATUS} value={v} />,
    },
    {
      title: 'Conexión',
      dataIndex: 'connection_status',
      key: 'connection_status',
      render: (v: number) => <StatusTag map={CONNECTION_STATUS} value={v} />,
      responsive: ['md'] as ('md')[],
    },
    {
      title: 'Balance',
      dataIndex: 'balance',
      key: 'balance',
      render: (v: number | null) => v != null ? `$${Number(v).toFixed(2)}` : '—',
      responsive: ['lg'] as ('lg')[],
    },
  ];

  return (
    <>
      <ResourceTable
        exportPath="/v1/deliverymen/export"
        exportParams={{ full_name: searchFilter || undefined }}
        title="Repartidores"
        dataSource={deliverymen}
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
        onView={(r) => setViewRecord(r)}
        onInactivate={canManage ? (id) => inactivateMutation.mutate(id) : undefined}
        onReactivate={canManage ? (id) => reactivateMutation.mutate(id) : undefined}
        onDelete={canManage ? (id) => deleteMutation.mutate(id) : undefined}
        extra={
          <Space>
            <Input
              placeholder="Buscar por nombre"
              prefix={<SearchOutlined />}
              style={{ width: 200 }}
              value={searchFilter}
              onChange={(e) => { setSearchFilter(e.target.value); setPage(1); }}
              allowClear
              size="small"
            />
          </Space>
        }
      />

      <Drawer title={`Repartidor #${viewRecord?.id}`} open={!!viewRecord} onClose={() => setViewRecord(null)} width={drawerWidth}>
        {viewRecord && (
          <>
            <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
              <Col xs={24} sm={12}>
                <Card size="small">
                  <Statistic
                    title="Balance"
                    value={viewRecord.balance ?? 0}
                    precision={2}
                    prefix="$"
                    valueStyle={{ color: (viewRecord.balance ?? 0) < 0 ? '#ff4d4f' : '#52c41a' }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12}>
                <Card size="small">
                  <Statistic
                    title="Conexión"
                    value={CONNECTION_STATUS[viewRecord.connection_status ?? 0]?.label ?? '—'}
                    valueStyle={{
                      fontSize: 16,
                      color: viewRecord.connection_status === 1 ? '#52c41a'
                           : viewRecord.connection_status === 2 ? '#fa8c16'
                           : '#8c8c8c',
                    }}
                  />
                </Card>
              </Col>
            </Row>

            <Tabs
              defaultActiveKey="resumen"
              items={[
                {
                  key: 'resumen',
                  label: 'Resumen',
                  children: (
                    <Descriptions column={1} bordered size="small">
                      <Descriptions.Item label="ID">{viewRecord.id}</Descriptions.Item>
                      <Descriptions.Item label="Nombre">{viewRecord.full_name || '—'}</Descriptions.Item>
                      <Descriptions.Item label="Teléfono">{viewRecord.phone_number ?? '—'}</Descriptions.Item>
                      <Descriptions.Item label="Email">{viewRecord.email ?? '—'}</Descriptions.Item>
                      <Descriptions.Item label="Folio">{viewRecord.folio ?? '—'}</Descriptions.Item>
                      <Descriptions.Item label="Estado">
                        <StatusTag map={ACTIVE_STATUS} value={viewRecord.active} />
                      </Descriptions.Item>
                      <Descriptions.Item label="Conexión">
                        <StatusTag map={CONNECTION_STATUS} value={viewRecord.connection_status} />
                      </Descriptions.Item>
                      <Descriptions.Item label="Registro">{viewRecord.created_at ?? '—'}</Descriptions.Item>
                    </Descriptions>
                  ),
                },
                {
                  key: 'kyc',
                  label: `Documentos (${detail?.deliverymanDocuments?.length ?? 0})`,
                  children: (
                    <>
                      {detail?.requirements && (
                        detail.requirements.length > 0 ? (
                          <Alert
                            type="info"
                            showIcon
                            style={{ marginBottom: 12 }}
                            message="Para poder repartir le falta:"
                            description={
                              <ul style={{ margin: 0, paddingLeft: 18 }}>
                                {detail.requirements.map((r) => (
                                  <li key={r.key}><strong>{r.label}</strong>: {r.detail}</li>
                                ))}
                              </ul>
                            }
                          />
                        ) : (
                          <Alert type="success" showIcon style={{ marginBottom: 12 }} message="Cumple todos los requisitos para repartir." />
                        )
                      )}

                      {profile && (
                        <Card size="small" style={{ marginBottom: 12 }} title="Flags de operación">
                          <Space direction="vertical" style={{ width: '100%' }}>
                            <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                              <span>Documentos verificados</span>
                              <Switch
                                checked={!!profile.documents_verified}
                                disabled={!canManage}
                                onChange={(checked) => flagsMutation.mutate({ id: viewRecord.id, data: { documents_verified: checked ? 1 : 0 } })}
                              />
                            </Space>
                            <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                              <span>Vehículo verificado</span>
                              <Switch
                                checked={!!profile.vehicle_verified}
                                disabled={!canManage}
                                onChange={(checked) => flagsMutation.mutate({ id: viewRecord.id, data: { vehicle_verified: checked ? 1 : 0 } })}
                              />
                            </Space>
                            <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                              <span>Tiene terminal</span>
                              <Switch
                                checked={!!profile.has_terminal}
                                disabled={!canManage}
                                onChange={(checked) => flagsMutation.mutate({ id: viewRecord.id, data: { has_terminal: checked ? 1 : 0 } })}
                              />
                            </Space>
                            <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                              <span>Tamaño de mochila</span>
                              <Select
                                style={{ width: 170 }}
                                disabled={!canManage}
                                placeholder="Sin definir"
                                value={profile.backpack_size ?? (profile.has_large_backpack ? 'large' : undefined)}
                                onChange={(value) => flagsMutation.mutate({ id: viewRecord.id, data: { backpack_size: value } })}
                                options={[
                                  { value: 'small', label: 'Pequeña (2 pedidos)' },
                                  { value: 'medium', label: 'Mediana (3 pedidos)' },
                                  { value: 'large', label: 'Grande (4 pedidos)' },
                                ]}
                              />
                            </Space>
                            <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                              <span>Mochila grande</span>
                              <Switch
                                checked={!!profile.has_large_backpack}
                                disabled={!canManage}
                                onChange={(checked) => flagsMutation.mutate({ id: viewRecord.id, data: { has_large_backpack: checked ? 1 : 0 } })}
                              />
                            </Space>
                          </Space>
                        </Card>
                      )}

                      {(detail?.deliverymanDocuments?.length ?? 0) > 0 ? (
                        <Space direction="vertical" style={{ width: '100%' }}>
                          {detail!.deliverymanDocuments!.map((doc) => (
                            <Card key={doc.id} size="small">
                              <Row justify="space-between" align="middle">
                                <Col>
                                  <div><strong>{doc.document_type}</strong></div>
                                  <Tag color={VERIFICATION_TAG[doc.verification_status]?.color ?? 'default'}>
                                    {VERIFICATION_TAG[doc.verification_status]?.label ?? doc.verification_status}
                                  </Tag>
                                  {!!doc.is_expired && <Tag color="volcano">Expirado</Tag>}
                                  {doc.file_url && (
                                    <div><a href={doc.file_url} target="_blank" rel="noreferrer">Ver documento</a></div>
                                  )}
                                </Col>
                                <Col>
                                  <Space style={canManage ? undefined : { display: 'none' }}>
                                    <Button size="small" icon={<CheckOutlined />} onClick={() => verifyDocMutation.mutate({ id: doc.id, status: 'approved' })} />
                                    <Button size="small" danger icon={<CloseOutlined />} onClick={() => { setRejectDoc(doc); setRejectReason(''); }} />
                                  </Space>
                                </Col>
                              </Row>
                            </Card>
                          ))}
                        </Space>
                      ) : <Empty description="Sin documentos KYC" />}
                    </>
                  ),
                },
                {
                  key: 'vehicle',
                  label: `Vehículo (${detail?.deliverymanVehicles?.length ?? 0})`,
                  children: (detail?.deliverymanVehicles?.length ?? 0) > 0 ? (
                    <Space direction="vertical" style={{ width: '100%' }}>
                      {detail!.deliverymanVehicles!.map((v) => (
                        <Card key={v.id} size="small">
                          <Row justify="space-between" align="middle">
                            <Col>
                              <div><strong>{v.vehicle_type}</strong> {v.brand} {v.model} {v.license_plate ? `— ${v.license_plate}` : ''}</div>
                              <Tag color={VERIFICATION_TAG[v.verification_status]?.color ?? 'default'}>
                                {VERIFICATION_TAG[v.verification_status]?.label ?? v.verification_status}
                              </Tag>
                              {!!v.is_primary && <Tag color="blue">Principal</Tag>}
                              <Space style={{ marginTop: 4 }}>
                                {v.photo_front_url && <a href={v.photo_front_url} target="_blank" rel="noreferrer">Frente</a>}
                                {v.photo_side_url && <a href={v.photo_side_url} target="_blank" rel="noreferrer">Lateral</a>}
                                {v.photo_back_url && <a href={v.photo_back_url} target="_blank" rel="noreferrer">Trasera</a>}
                              </Space>
                            </Col>
                            <Col>
                              <Space style={canManage ? undefined : { display: 'none' }}>
                                <Button size="small" icon={<CheckOutlined />} onClick={() => verifyVehicleMutation.mutate({ id: v.id, status: 'approved' })} />
                                <Button size="small" danger icon={<CloseOutlined />} onClick={() => verifyVehicleMutation.mutate({ id: v.id, status: 'rejected' })} />
                              </Space>
                            </Col>
                          </Row>
                        </Card>
                      ))}
                    </Space>
                  ) : <Empty description="Sin vehículo registrado" />,
                },
              ]}
            />

            <Divider style={{ margin: '16px 0' }} />

            {canPayWallet && (
              <Button type="primary" block onClick={() => { setPaymentModal(true); paymentForm.setFieldsValue({ deliveryman_auth_id: viewRecord.id }); }}>
                Registrar pago en wallet
              </Button>
            )}

            {canManage && (
              <Popconfirm
                title="¿Cerrar la sesión de este repartidor?"
                description="Invalida sus tokens y finaliza sus sesiones activas en todos sus dispositivos."
                onConfirm={() => forceLogoutMutation.mutate(viewRecord.id)}
                okText="Cerrar sesión"
                cancelText="Cancelar"
              >
                <Button danger block loading={forceLogoutMutation.isPending} style={{ marginTop: 8 }}>
                  Cerrar sesión
                </Button>
              </Popconfirm>
            )}
          </>
        )}
      </Drawer>

      <Modal title="Registrar pago en wallet" open={paymentModal} onCancel={() => setPaymentModal(false)} footer={null}>
        <Form form={paymentForm} layout="vertical" onFinish={(v) => payMutation.mutate(v)}>
          <Form.Item name="deliveryman_auth_id" hidden><Input /></Form.Item>
          <Form.Item label="Monto" name="amount" rules={[{ required: true }]}>
            <InputNumber min={0.01} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Método de pago" name="payment_method" rules={[{ required: true }]}>
            <Select options={[
              { value: 1, label: 'Efectivo' },
              { value: 2, label: 'Transferencia' },
              { value: 3, label: 'Otro' },
            ]} />
          </Form.Item>
          <Form.Item label="Referencia" name="reference">
            <Input />
          </Form.Item>
          <Form.Item label="Notas" name="notes">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={payMutation.isPending} block>
            Registrar
          </Button>
        </Form>
      </Modal>

      <Modal
        title="Rechazar documento"
        open={!!rejectDoc}
        onCancel={() => setRejectDoc(null)}
        okText="Rechazar"
        okButtonProps={{ danger: true, disabled: !rejectReason.trim(), loading: verifyDocMutation.isPending }}
        onOk={() => rejectDoc && verifyDocMutation.mutate({ id: rejectDoc.id, status: 'rejected', reason: rejectReason.trim() })}
      >
        <p>El repartidor verá este motivo en su app para corregirlo.</p>
        <Input.TextArea
          rows={3}
          maxLength={255}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Ej. La foto está borrosa o el documento está vencido"
        />
      </Modal>
    </>
  );
}
