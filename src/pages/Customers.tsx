import { useState } from 'react';
import { Drawer, Form, Input, App, Button, Descriptions, Space, Popconfirm } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customersApi } from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { StatusTag } from '@/components/common/StatusTag';
import { ACTIVE_STATUS } from '@/constants/enums';
import dayjs from 'dayjs';
import { SearchOutlined } from '@ant-design/icons';
import { useHasPermission } from '@/hooks/usePermission';

interface Customer {
  id: number;
  email?: string;
  username?: string;
  phone_number?: string;
  full_name?: string;
  folio?: string;
  active?: number;
  created_at?: string;
}

export default function CustomersPage() {
  // Solo oculta las acciones: el servidor exige manage_customers.
  const canManage = useHasPermission('manage_customers');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const drawerWidth = useDrawerWidth(520);

  const [page, setPage]             = useState(1);
  const [pageSize, setPageSize]     = useState(20);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState<Customer | null>(null);
  const [editing, setEditing]       = useState<Customer | null>(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['customers', page, pageSize, searchFilter],
    queryFn: () => customersApi.list({ page, 'per-page': pageSize, full_name: searchFilter || undefined }),
  });

  const saveMutation = useMutation({
    mutationFn: (values: Partial<Customer>) =>
      editing ? customersApi.update(editing.id, values) : customersApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Actualizado' : 'Creado');
      qc.invalidateQueries({ queryKey: ['customers'] });
      setDrawerOpen(false);
    },
    onError: () => message.error('Error al guardar'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => customersApi.delete(id),
    onSuccess: () => { message.success('Eliminado'); qc.invalidateQueries({ queryKey: ['customers'] }); },
  });

  const inactivateMutation = useMutation({
    mutationFn: (id: number) => customersApi.inactivate(id),
    onSuccess: () => { message.success('Inactivado'); qc.invalidateQueries({ queryKey: ['customers'] }); },
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: number) => customersApi.reactivate(id),
    onSuccess: () => { message.success('Reactivado'); qc.invalidateQueries({ queryKey: ['customers'] }); },
  });

  const forceLogoutMutation = useMutation({
    mutationFn: (id: number) => customersApi.forceLogout(id),
    onSuccess: () => { message.success('Sesión cerrada'); qc.invalidateQueries({ queryKey: ['customers'] }); },
    onError: () => message.error('Error al cerrar la sesión'),
  });

  const customers  = (data?.data?.data?.items ?? []) as Customer[];
  const pagination = data?.data?.data?.pagination;

  const openCreate = () => { setEditing(null); form.resetFields(); setDrawerOpen(true); };
  const openEdit   = (r: Customer) => { setEditing(r); form.setFieldsValue(r); setDrawerOpen(true); };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Nombre',
      dataIndex: 'full_name',
      key: 'full_name',
      ellipsis: true,
      render: (v: string, r: Customer) => v || r.username || '—',
    },
    {
      title: 'Teléfono',
      dataIndex: 'phone_number',
      key: 'phone_number',
      responsive: ['sm'] as ('sm')[],
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      ellipsis: true,
      responsive: ['md'] as ('md')[],
    },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      render: (v: number) => <StatusTag map={ACTIVE_STATUS} value={v} />,
    },
    {
      title: 'Registro',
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
        exportPath="/v1/customers/export"
        exportParams={{ full_name: searchFilter || undefined }}
        title="Clientes"
        dataSource={customers}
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
        onDelete={canManage ? (id) => deleteMutation.mutate(id) : undefined}
        onInactivate={canManage ? (id) => inactivateMutation.mutate(id) : undefined}
        onReactivate={canManage ? (id) => reactivateMutation.mutate(id) : undefined}
        onCreate={canManage ? openCreate : undefined}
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

      {/* View drawer */}
      <Drawer title={`Cliente: ${viewRecord?.full_name || viewRecord?.email || `#${viewRecord?.id}`}`} open={!!viewRecord} onClose={() => setViewRecord(null)} width={drawerWidth}>
        {viewRecord && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="ID">{viewRecord.id}</Descriptions.Item>
            <Descriptions.Item label="Nombre">{viewRecord.full_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Email">{viewRecord.email || '—'}</Descriptions.Item>
            <Descriptions.Item label="Teléfono">{viewRecord.phone_number || '—'}</Descriptions.Item>
            <Descriptions.Item label="Usuario">{viewRecord.username || '—'}</Descriptions.Item>
            <Descriptions.Item label="Folio">{viewRecord.folio || '—'}</Descriptions.Item>
            <Descriptions.Item label="Estado">
              <StatusTag map={ACTIVE_STATUS} value={viewRecord.active} />
            </Descriptions.Item>
            <Descriptions.Item label="Registro">{viewRecord.created_at ? dayjs(viewRecord.created_at).format('DD/MM/YYYY') : '—'}</Descriptions.Item>
          </Descriptions>
        )}
        {canManage && viewRecord && (
          <Popconfirm
            title="¿Cerrar la sesión de este cliente?"
            description="Invalida su token de autenticación."
            onConfirm={() => forceLogoutMutation.mutate(viewRecord.id)}
            okText="Cerrar sesión"
            cancelText="Cancelar"
          >
            <Button danger block loading={forceLogoutMutation.isPending} style={{ marginTop: 16 }}>
              Cerrar sesión
            </Button>
          </Popconfirm>
        )}
      </Drawer>

      <Drawer title={editing ? 'Editar cliente' : 'Nuevo cliente'} open={drawerOpen} onClose={() => setDrawerOpen(false)} width={drawerWidth}>
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item label="Nombre" name="full_name">
            <Input />
          </Form.Item>
          <Form.Item label="Teléfono" name="phone_number">
            <Input />
          </Form.Item>
          <Form.Item label="Email" name="email" rules={[{ type: 'email', message: 'Email inválido' }]}>
            <Input type="email" />
          </Form.Item>
          <Form.Item label="Usuario" name="username">
            <Input />
          </Form.Item>
          <Form.Item label="Contraseña" name="password" rules={editing ? [] : [{ required: true, min: 6, message: 'Mínimo 6 caracteres' }]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            Guardar
          </Button>
        </Form>
      </Drawer>
    </>
  );
}
