import { useState } from 'react';
import {
  Table, Button, Modal, Form, Input, Select, App, Space, Popconfirm, Card, Tag,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { catalogsApi, CatalogType } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface Catalog {
  id: number;
  catalog_id: number;
  catalog_type: number;
  catalog_name: string;
  active: number;
}

export default function CatalogsPage() {
  // Solo oculta las acciones: el servidor exige manage_catalogs.
  const canManage = useHasPermission('manage_catalogs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [selectedType, setSelectedType] = useState<number | undefined>(undefined);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Catalog | null>(null);
  const [form] = Form.useForm();

  const { data: typesData } = useQuery({
    queryKey: ['catalog-types'],
    queryFn: () => catalogsApi.types(),
  });

  const types = (typesData?.data?.data ?? []) as CatalogType[];

  const { data, isLoading } = useQuery({
    queryKey: ['catalogs', selectedType],
    queryFn: () => catalogsApi.list({ type: selectedType, 'per-page': 100 }),
    enabled: !!selectedType,
  });

  const saveMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      editing
        ? catalogsApi.update(editing.id, values)
        : catalogsApi.create({ ...values, catalog_type: selectedType }),
    onSuccess: () => {
      message.success(editing ? 'Catálogo actualizado' : 'Catálogo creado');
      qc.invalidateQueries({ queryKey: ['catalogs', selectedType] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar'),
  });

  const toggleMutation = useMutation({
    mutationFn: (r: Catalog) => (r.active ? catalogsApi.inactivate(r.id) : catalogsApi.reactivate(r.id)),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['catalogs', selectedType] });
    },
    onError: () => message.error('Error al cambiar el estado'),
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (r: Catalog) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); form.resetFields(); };

  const list = (data?.data?.data?.items ?? []) as Catalog[];
  const typeOptions = types.map((t) => ({ value: t.catalog_type, label: t.plural_name }));
  const currentType = types.find((t) => t.catalog_type === selectedType);

  const columns = [
    { title: 'Clave', dataIndex: 'catalog_id', key: 'catalog_id', width: 80 },
    { title: 'Nombre', dataIndex: 'catalog_name', key: 'catalog_name' },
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
      render: (_: unknown, r: Catalog) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm
            title={r.active ? '¿Inactivar?' : '¿Reactivar?'}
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
      <Space style={{ marginBottom: 12 }} wrap>
        <Select
          placeholder="Tipo de catálogo"
          style={{ width: 260 }}
          options={typeOptions}
          value={selectedType}
          onChange={setSelectedType}
          showSearch
          optionFilterProp="label"
        />
        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate} disabled={!selectedType}>
            Nuevo registro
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} registros` }}
          locale={{ emptyText: selectedType ? 'Sin registros' : 'Elige un tipo de catálogo arriba' }}
        />
      </Card>

      <Modal
        title={editing ? 'Editar registro' : `Nuevo registro — ${currentType?.singular_name ?? ''}`}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item label="Nombre" name="catalog_name" rules={[{ required: true, max: 100 }]}>
            <Input maxLength={100} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
