import { useState } from 'react';
import {
  Table, Button, Modal, Form, Input, InputNumber, Select, App, Space, Popconfirm,
  Card, Tag, Image, Upload, Avatar, UploadProps,
} from 'antd';
import { PlusOutlined, EditOutlined, UploadOutlined, PictureOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { promotionsApi, subsidiariesApi, Promotion } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface Subsidiary {
  id: number;
  name: string;
}

export default function PromotionsPage() {
  // Solo oculta las acciones: el servidor exige manage_products.
  const canManage = useHasPermission('manage_products');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [storeFilter, setStoreFilter] = useState<number | undefined>(undefined);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['promotions', storeFilter],
    queryFn: () => promotionsApi.list({ ...(storeFilter ? { subsidiary_id: storeFilter } : {}) }),
  });

  const { data: storesData } = useQuery({
    queryKey: ['subsidiaries-list'],
    queryFn: () => subsidiariesApi.list({ 'per-page': 200 }),
  });

  const saveMutation = useMutation({
    mutationFn: (values: Partial<Promotion>) =>
      editing ? promotionsApi.update(editing.id, values) : promotionsApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Promoción actualizada' : 'Promoción creada');
      qc.invalidateQueries({ queryKey: ['promotions'] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar'),
  });

  const uploadMutation = useMutation({
    mutationFn: ({ id, file }: { id: number; file: File }) => promotionsApi.uploadImage(id, file),
    onSuccess: () => {
      message.success('Imagen actualizada');
      qc.invalidateQueries({ queryKey: ['promotions'] });
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al subir la imagen'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => promotionsApi.delete(id),
    onSuccess: () => {
      message.success('Promoción desactivada');
      qc.invalidateQueries({ queryKey: ['promotions'] });
    },
    onError: () => message.error('Error al desactivar'),
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (r: Promotion) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); form.resetFields(); };

  const list = (data?.data?.data?.items ?? []) as Promotion[];
  const stores = (storesData?.data?.data?.items ?? []) as Subsidiary[];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    {
      title: 'Imagen',
      key: 'image',
      width: 90,
      render: (_: unknown, r: Promotion) =>
        r.image_url
          ? <Image src={r.image_url} width={56} height={56} style={{ objectFit: 'cover', borderRadius: 6 }} />
          : <Avatar shape="square" size={56} icon={<PictureOutlined />} />,
    },
    { title: 'Título', dataIndex: 'title', key: 'title' },
    {
      title: 'Tienda',
      dataIndex: 'subsidiary_name',
      key: 'subsidiary_name',
      render: (v: string | null, r: Promotion) => v ?? `#${r.subsidiary_id}`,
    },
    {
      title: 'Precio',
      key: 'price',
      width: 100,
      render: (_: unknown, r: Promotion) =>
        r.price != null ? `$${Number(r.price).toFixed(2)}` : '—',
    },
    { title: 'Orden', dataIndex: 'sort_number', key: 'sort_number', width: 80 },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      width: 90,
      render: (v: number) => (v ? <Tag color="green">Activo</Tag> : <Tag color="red">Inactivo</Tag>),
    },
    {
      title: 'Acciones',
      key: 'actions',
      width: 200,
      render: (_: unknown, r: Promotion) => (
        <Space>
          <Upload
            showUploadList={false}
            accept="image/*"
            beforeUpload={(file: File) => {
              uploadMutation.mutate({ id: r.id, file });
              return Upload.LIST_IGNORE;
            }}
          >
            <Button size="small" icon={<UploadOutlined />} />
          </Upload>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm title="¿Desactivar promoción?" onConfirm={() => deleteMutation.mutate(r.id)}>
            <Button size="small" danger>Desactivar</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const uploadProps: UploadProps = { showUploadList: false, accept: 'image/*' };

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Nueva promoción
          </Button>
        )}
        <Select
          allowClear
          placeholder="Filtrar por tienda"
          style={{ width: 240 }}
          showSearch
          optionFilterProp="label"
          value={storeFilter}
          onChange={(v) => setStoreFilter(v)}
          options={stores.map((s) => ({ value: s.id, label: s.name }))}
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} registros` }}
        />
      </Card>

      <Modal
        title={editing ? 'Editar promoción' : 'Nueva promoción'}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnHidden
        width={560}
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item label="Tienda" name="subsidiary_id" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={stores.map((s) => ({ value: s.id, label: s.name }))}
              disabled={!!editing}
            />
          </Form.Item>
          <Form.Item label="Título" name="title" rules={[{ required: true, max: 255 }]}>
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item label="Descripción" name="description">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item label="Precio" name="price">
            <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Orden (sort_number)" name="sort_number">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>

          {editing && (
            <Form.Item label="Imagen">
              <Space direction="vertical">
                {editing.image_url && (
                  <Image src={editing.image_url} width={160} style={{ borderRadius: 8 }} />
                )}
                <Upload
                  {...uploadProps}
                  beforeUpload={(file: File) => {
                    uploadMutation.mutate({ id: editing.id, file });
                    return Upload.LIST_IGNORE;
                  }}
                >
                  <Button icon={<UploadOutlined />} loading={uploadMutation.isPending}>
                    Subir imagen
                  </Button>
                </Upload>
              </Space>
            </Form.Item>
          )}

          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
