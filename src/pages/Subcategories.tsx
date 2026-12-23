import { useState } from 'react';
import {
  Table, Button, Modal, Form, Input, Select, App, Space, Popconfirm, Card, Tag,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { subcategoriesApi, productCategoriesApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface Subcategory {
  id: number;
  product_category_id: number;
  product_category_name?: string;
  name: string;
  slug: string;
  active: number;
}

export default function SubcategoriesPage() {
  // Solo oculta las acciones: el servidor exige manage_catalogs.
  const canManage = useHasPermission('manage_catalogs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subcategory | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['subcategories'],
    queryFn: () => subcategoriesApi.list({ 'per-page': 100 }),
  });

  const { data: catData } = useQuery({
    queryKey: ['product-categories-options'],
    queryFn: () => productCategoriesApi.list({ 'per-page': 100 }),
  });

  const saveMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      editing ? subcategoriesApi.update(editing.id, values) : subcategoriesApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Subcategoría actualizada' : 'Subcategoría creada');
      qc.invalidateQueries({ queryKey: ['subcategories'] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar la subcategoría'),
  });

  const toggleMutation = useMutation({
    mutationFn: (r: Subcategory) => subcategoriesApi.update(r.id, { active: r.active ? 0 : 1 }),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['subcategories'] });
    },
    onError: () => message.error('Error al cambiar el estado'),
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (r: Subcategory) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); form.resetFields(); };

  const list = (data?.data?.data?.items ?? []) as Subcategory[];
  const categories = (catData?.data?.data?.items ?? []) as Array<{ id: number; name: string }>;
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: 'Nombre', dataIndex: 'name', key: 'name' },
    {
      title: 'Categoría',
      key: 'category',
      render: (_: unknown, r: Subcategory) => r.product_category_name ?? `#${r.product_category_id}`,
    },
    { title: 'Slug', dataIndex: 'slug', key: 'slug', responsive: ['md'] as ('md')[] },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      width: 90,
      render: (v: number) => (v ? <Tag color="green">Activa</Tag> : <Tag color="red">Inactiva</Tag>),
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: Subcategory) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm
            title={r.active ? '¿Inactivar esta subcategoría?' : '¿Reactivar esta subcategoría?'}
            onConfirm={() => toggleMutation.mutate(r)}
          >
            <Button size="small">{r.active ? 'Inactivar' : 'Reactivar'}</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Nueva subcategoría
          </Button>
        )}
      </Space>

      <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={list}
          columns={canManage ? columns : columns.filter((c) => c.key !== 'actions')}
          rowKey="id"
          loading={isLoading}
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 20, showTotal: (t) => `${t} subcategorías` }}
        />
      </Card>

      <Modal
        title={editing ? 'Editar subcategoría' : 'Nueva subcategoría'}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item label="Categoría" name="product_category_id" rules={[{ required: true }]}>
            <Select options={categoryOptions} showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item label="Nombre" name="name" rules={[{ required: true, max: 150 }]}>
            <Input maxLength={150} />
          </Form.Item>
          <Form.Item label="Slug" name="slug" rules={[{ required: true, max: 150 }]}>
            <Input maxLength={150} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
