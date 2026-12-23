import { useState } from 'react';
import {
  Table, Button, Modal, Form, Input, App, Space, Popconfirm, Card, Tag,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productCategoriesApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface ProductCategory {
  id: number;
  name: string;
  slug: string;
  icon_path?: string | null;
  active: number;
}

export default function ProductCategoriesPage() {
  // Solo oculta las acciones: el servidor exige manage_catalogs.
  const canManage = useHasPermission('manage_catalogs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductCategory | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['product-categories'],
    queryFn: () => productCategoriesApi.list({ 'per-page': 100 }),
  });

  const saveMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      editing ? productCategoriesApi.update(editing.id, values) : productCategoriesApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Categoría actualizada' : 'Categoría creada');
      qc.invalidateQueries({ queryKey: ['product-categories'] });
      qc.invalidateQueries({ queryKey: ['product-categories-options'] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar la categoría'),
  });

  const toggleMutation = useMutation({
    mutationFn: (r: ProductCategory) => productCategoriesApi.update(r.id, { active: r.active ? 0 : 1 }),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['product-categories'] });
    },
    onError: () => message.error('Error al cambiar el estado'),
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (r: ProductCategory) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); form.resetFields(); };

  const list = (data?.data?.data?.items ?? []) as ProductCategory[];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: 'Nombre', dataIndex: 'name', key: 'name' },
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
      render: (_: unknown, r: ProductCategory) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm
            title={r.active ? '¿Inactivar esta categoría?' : '¿Reactivar esta categoría?'}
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
            Nueva categoría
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} categorías` }}
        />
      </Card>

      <Modal
        title={editing ? 'Editar categoría' : 'Nueva categoría'}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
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
