import { useState } from 'react';
import {
  Drawer, Descriptions, App, Grid, Form, Input, InputNumber, Select,
  Button, Image, Upload, Avatar, Typography, Divider, Space, Modal, Alert,
} from 'antd';
import { UploadOutlined, ShopOutlined, SearchOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { subsidiariesApi, type DuplicateSubsidiaryPayload } from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { StatusTag } from '@/components/common/StatusTag';
import { ACTIVE_STATUS } from '@/constants/enums';
import dayjs from 'dayjs';
import { useHasPermission } from '@/hooks/usePermission';

const { useBreakpoint } = Grid;
const { Text } = Typography;

interface Subsidiary {
  id: number;
  name?: string;
  slug?: string;
  folio?: string;
  email?: string;
  phone_number?: string;
  whatsapp_number?: string;
  address?: string;
  city?: string;
  state?: string;
  web_description?: string;
  platform_comission_percentage?: string | number;
  priority_tier?: number | null;
  logo_url?: string | null;
  banner_url?: string | null;
  active?: number;
  partner_id?: number;
  created_at?: string;
}

const IMG_FALLBACK =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function ImageUploadField({
  label,
  currentUrl,
  uploading,
  onUpload,
}: {
  label: string;
  currentUrl?: string | null;
  uploading: boolean;
  onUpload: (file: File) => void;
}) {
  return (
    <div style={{ marginBottom: 16 }}>
      <Text strong>{label}</Text>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
        {currentUrl ? (
          <Image
            src={currentUrl}
            width={96}
            height={96}
            style={{ objectFit: 'cover', borderRadius: 8 }}
            fallback={IMG_FALLBACK}
          />
        ) : (
          <Avatar shape="square" size={96} icon={<ShopOutlined />} />
        )}
        <Upload
          showUploadList={false}
          accept="image/*"
          beforeUpload={(file) => {
            onUpload(file);
            return false;
          }}
        >
          <Button icon={<UploadOutlined />} loading={uploading}>
            Subir {label.toLowerCase()}
          </Button>
        </Upload>
      </div>
    </div>
  );
}

export default function SubsidiariesPage() {
  // Solo oculta las acciones: el servidor exige manage_subsidiaries.
  const canManage = useHasPermission('manage_subsidiaries');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const drawerWidth = useDrawerWidth(520);

  const [page, setPage]             = useState(1);
  const [pageSize, setPageSize]     = useState(20);
  const [viewRecord, setViewRecord] = useState<Subsidiary | null>(null);
  const [editRecord, setEditRecord] = useState<Subsidiary | null>(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [duplicateRecord, setDuplicateRecord] = useState<Subsidiary | null>(null);
  const [form] = Form.useForm();
  const [duplicateForm] = Form.useForm<DuplicateSubsidiaryPayload>();

  const { data, isLoading } = useQuery({
    queryKey: ['subsidiaries', page, pageSize, searchFilter],
    queryFn: () => subsidiariesApi.list({ page, 'per-page': pageSize, name: searchFilter || undefined }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['subsidiaries'] });
  const onError = (err: { response?: { data?: { message?: string } } }) =>
    message.error(err?.response?.data?.message ?? 'Error en la operación');

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: Partial<Subsidiary> }) =>
      subsidiariesApi.update(id, values),
    onSuccess: () => {
      message.success('Tienda actualizada');
      invalidate();
      setEditRecord(null);
    },
    onError,
  });

  const uploadMutation = useMutation({
    mutationFn: ({ id, file, type }: { id: number; file: File; type: 'logo' | 'banner' }) =>
      subsidiariesApi.uploadImage(id, file, type),
    onSuccess: (res, vars) => {
      message.success(`${vars.type === 'logo' ? 'Logo' : 'Banner'} actualizado`);
      invalidate();
      // Refresh the preview inside the open drawer.
      setEditRecord((prev) =>
        prev ? { ...prev, [`${vars.type}_url`]: res.data.data.url } : prev,
      );
    },
    onError,
  });

  const duplicateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: DuplicateSubsidiaryPayload }) =>
      subsidiariesApi.duplicate(id, values),
    onSuccess: (res) => {
      const d = res.data.data;
      message.success(`Tienda duplicada con ${d.products_copied} productos`);
      invalidate();
      setDuplicateRecord(null);
      duplicateForm.resetFields();
    },
    onError,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => subsidiariesApi.delete(id),
    onSuccess: () => { message.success('Eliminado'); invalidate(); },
    onError,
  });

  const subsidiaries = (data?.data?.data?.items ?? []) as Subsidiary[];
  const pagination   = data?.data?.data?.pagination;

  const openEdit = (r: Subsidiary) => {
    setEditRecord(r);
    form.setFieldsValue({
      name: r.name,
      email: r.email,
      phone_number: r.phone_number,
      whatsapp_number: r.whatsapp_number,
      address: r.address,
      city: r.city,
      state: r.state,
      web_description: r.web_description,
      platform_comission_percentage: r.platform_comission_percentage,
      priority_tier: r.priority_tier ?? undefined,
      active: r.active,
    });
  };

  const openDuplicate = (r: Subsidiary) => {
    duplicateForm.resetFields();
    duplicateForm.setFieldsValue({ name: `${r.name ?? ''} (copia)` });
    setDuplicateRecord(r);
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Logo',
      dataIndex: 'logo_url',
      key: 'logo',
      width: 70,
      render: (v: string | null) =>
        v ? (
          <Avatar shape="square" size={40} src={v} />
        ) : (
          <Avatar shape="square" size={40} icon={<ShopOutlined />} />
        ),
    },
    { title: 'Nombre', dataIndex: 'name', key: 'name', ellipsis: true },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      render: (v: number) => <StatusTag map={ACTIVE_STATUS} value={v} />,
    },
    {
      title: 'Fecha',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 110,
      render: (v: string) => v ? dayjs(v).format('DD/MM/YYYY') : '—',
      responsive: ['lg'] as ('lg')[],
    },
  ];

  return (
    <>
      <ResourceTable
        exportPath="/v1/subsidiaries/export"
        exportParams={{ name: searchFilter || undefined }}
        title="Tiendas"
        dataSource={subsidiaries}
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
        onEdit={canManage ? openEdit : undefined}
        onDuplicate={canManage ? openDuplicate : undefined}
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

      {/* ── Duplicate modal ── */}
      <Modal
        title={`Duplicar tienda: ${duplicateRecord?.name ?? ''}`}
        open={!!duplicateRecord}
        onCancel={() => setDuplicateRecord(null)}
        onOk={() => duplicateForm.submit()}
        okText="Duplicar"
        cancelText="Cancelar"
        confirmLoading={duplicateMutation.isPending}
        destroyOnClose
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Se copian los datos de la tienda, sus productos y sus fotografías. Solo cambian los campos de abajo."
        />
        <Form
          form={duplicateForm}
          layout="vertical"
          onFinish={(values) =>
            duplicateRecord && duplicateMutation.mutate({ id: duplicateRecord.id, values })
          }
        >
          <Form.Item
            label="Nombre de la sucursal"
            name="name"
            validateTrigger="onBlur"
            hasFeedback
            rules={[
              { required: true, max: 255 },
              {
                // onBlur: revisa si ya existe una tienda con ese nombre.
                validator: async (_, value?: string) => {
                  const name = (value ?? '').trim();
                  if (!name) return;
                  const res = await subsidiariesApi.checkName(name);
                  if (res.data.data.exists) {
                    throw new Error('Ya existe una sucursal con ese nombre');
                  }
                },
              },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item label="Correo electrónico" name="email" rules={[{ type: 'email' }, { max: 255 }]}>
            <Input />
          </Form.Item>
          <Form.Item label="Teléfono" name="phone_number" rules={[{ max: 20 }]}>
            <Input />
          </Form.Item>
          <Form.Item label="WhatsApp" name="whatsapp_number" rules={[{ max: 20 }]}>
            <Input />
          </Form.Item>
          <Space style={{ width: '100%' }} size={12} align="start">
            <Form.Item label="Latitud" name="latitude" rules={[{ required: true }]}>
              <InputNumber min={-90} max={90} step={0.000001} style={{ width: 180 }} />
            </Form.Item>
            <Form.Item label="Longitud" name="longitude" rules={[{ required: true }]}>
              <InputNumber min={-180} max={180} step={0.000001} style={{ width: 180 }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      {/* ── View drawer ── */}
      <Drawer
        title={`Tienda: ${viewRecord?.name ?? ''}`}
        open={!!viewRecord}
        onClose={() => setViewRecord(null)}
        width={drawerWidth}
      >
        {viewRecord && (
          <>
            <Space direction="vertical" style={{ width: '100%' }} size={16}>
              {viewRecord.banner_url && (
                <Image
                  src={viewRecord.banner_url}
                  width="100%"
                  height={120}
                  style={{ objectFit: 'cover', borderRadius: 8 }}
                  fallback={IMG_FALLBACK}
                />
              )}
              {viewRecord.logo_url && (
                <div style={{ textAlign: 'center' }}>
                  <Image
                    src={viewRecord.logo_url}
                    width={100}
                    height={100}
                    style={{ objectFit: 'cover', borderRadius: 8 }}
                    fallback={IMG_FALLBACK}
                  />
                </div>
              )}
            </Space>
            <Descriptions column={isMobile ? 1 : 2} bordered size="small" style={{ marginTop: 16 }}>
              <Descriptions.Item label="ID">{viewRecord.id}</Descriptions.Item>
              <Descriptions.Item label="Folio">{viewRecord.folio ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Nombre">{viewRecord.name ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Email">{viewRecord.email ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Teléfono">{viewRecord.phone_number ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Ciudad">{viewRecord.city ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Dirección" span={2}>{viewRecord.address ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Estado">
                <StatusTag map={ACTIVE_STATUS} value={viewRecord.active} />
              </Descriptions.Item>
              <Descriptions.Item label="Fecha">
                {viewRecord.created_at ? dayjs(viewRecord.created_at).format('DD/MM/YYYY') : '—'}
              </Descriptions.Item>
            </Descriptions>
          </>
        )}
      </Drawer>

      {/* ── Edit drawer ── */}
      <Drawer
        title={`Editar: ${editRecord?.name ?? ''}`}
        open={!!editRecord}
        onClose={() => setEditRecord(null)}
        width={drawerWidth}
      >
        {editRecord && (
          <>
            <ImageUploadField
              label="Logo"
              currentUrl={editRecord.logo_url}
              uploading={uploadMutation.isPending && uploadMutation.variables?.type === 'logo'}
              onUpload={(file) => uploadMutation.mutate({ id: editRecord.id, file, type: 'logo' })}
            />
            <ImageUploadField
              label="Banner"
              currentUrl={editRecord.banner_url}
              uploading={uploadMutation.isPending && uploadMutation.variables?.type === 'banner'}
              onUpload={(file) => uploadMutation.mutate({ id: editRecord.id, file, type: 'banner' })}
            />

            <Divider style={{ margin: '12px 0' }} />

            <Form
              form={form}
              layout="vertical"
              onFinish={(v) => updateMutation.mutate({ id: editRecord.id, values: v })}
            >
              <Form.Item label="Nombre" name="name" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item label="Email" name="email">
                <Input />
              </Form.Item>
              <Form.Item label="Teléfono" name="phone_number">
                <Input />
              </Form.Item>
              <Form.Item label="WhatsApp" name="whatsapp_number">
                <Input />
              </Form.Item>
              <Form.Item label="Dirección" name="address">
                <Input />
              </Form.Item>
              <Form.Item label="Ciudad" name="city">
                <Input />
              </Form.Item>
              <Form.Item label="Estado/Región" name="state">
                <Input />
              </Form.Item>
              <Form.Item label="Descripción web" name="web_description">
                <Input.TextArea rows={2} />
              </Form.Item>
              <Form.Item label="Comisión plataforma (%)" name="platform_comission_percentage">
                <InputNumber min={0} max={100} step={0.01} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item label="Prioridad de la tienda" name="priority_tier" extra="Define el orden de atención en alta demanda.">
                <Select
                  allowClear
                  placeholder="Sin definir"
                  options={[{ value: 1, label: 'Alta' }, { value: 2, label: 'Media' }, { value: 3, label: 'Baja' }]}
                />
              </Form.Item>
              <Form.Item label="Activa" name="active">
                <Select options={[{ value: 1, label: 'Sí' }, { value: 0, label: 'No' }]} />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={updateMutation.isPending} block>
                Guardar
              </Button>
            </Form>
          </>
        )}
      </Drawer>
    </>
  );
}
