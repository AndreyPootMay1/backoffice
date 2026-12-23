import { useState } from 'react';
import { Table, Button, Modal, Form, Input, App, Tag, Space, Popconfirm, Card } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface AdminUser {
  id: number;
  username: string;
  email: string;
  roles?: string;
  blocked_at: number | null;
  confirmed_at: number | null;
  last_login_at: number | null;
  created_at: number;
}

function formatTs(ts: number | null): string {
  return ts ? new Date(ts * 1000).toLocaleString() : '—';
}

export default function UsersPage() {
  // Solo oculta las acciones: el servidor exige manage_users.
  const canManage = useHasPermission('manage_users');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => usersApi.list({ 'per-page': 100 }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin-users'] });
  const onError = (err: { response?: { data?: { message?: string } } }) =>
    message.error(err?.response?.data?.message ?? 'Error en la operación');

  const createMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) => usersApi.create(values),
    onSuccess: () => {
      message.success('Usuario creado');
      invalidate();
      setCreateOpen(false);
      form.resetFields();
    },
    onError,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: Record<string, unknown> }) =>
      usersApi.update(id, values),
    onSuccess: () => {
      message.success('Usuario actualizado');
      invalidate();
      setEditUser(null);
      form.resetFields();
    },
    onError,
  });

  const blockMutation = useMutation({
    mutationFn: (u: AdminUser) => (u.blocked_at ? usersApi.unblock(u.id) : usersApi.block(u.id)),
    onSuccess: () => {
      message.success('Estado actualizado');
      invalidate();
    },
    onError,
  });

  const list = (data?.data?.data?.items ?? []) as AdminUser[];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    { title: 'Usuario', dataIndex: 'username', key: 'username', ellipsis: true },
    { title: 'Email', dataIndex: 'email', key: 'email', ellipsis: true },
    { title: 'Roles', dataIndex: 'roles', key: 'roles', ellipsis: true },
    {
      title: 'Estado',
      key: 'status',
      width: 100,
      render: (_: unknown, r: AdminUser) =>
        r.blocked_at ? <Tag color="red">Bloqueado</Tag> : <Tag color="green">Activo</Tag>,
    },
    {
      title: 'Último acceso',
      key: 'last_login',
      width: 170,
      render: (_: unknown, r: AdminUser) => formatTs(r.last_login_at),
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: AdminUser) => (
        <Space>
          <Button
            size="small"
            onClick={() => {
              setEditUser(r);
              form.setFieldsValue({ username: r.username, email: r.email, password: '' });
            }}
          >
            Editar
          </Button>
          <Popconfirm
            title={r.blocked_at ? '¿Desbloquear este usuario?' : '¿Bloquear este usuario?'}
            onConfirm={() => blockMutation.mutate(r)}
          >
            <Button size="small" danger={!r.blocked_at}>
              {r.blocked_at ? 'Desbloquear' : 'Bloquear'}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const userForm = (mode: 'create' | 'edit') => (
    <Form
      form={form}
      layout="vertical"
      onFinish={(v) => {
        const values = { ...v };
        if (mode === 'edit' && !values.password) delete values.password;
        if (mode === 'create') createMutation.mutate(values);
        else if (editUser) updateMutation.mutate({ id: editUser.id, values });
      }}
    >
      <Form.Item label="Usuario" name="username" rules={[{ required: true }]}>
        <Input />
      </Form.Item>
      <Form.Item label="Email" name="email" rules={[{ required: true, type: 'email' }]}>
        <Input />
      </Form.Item>
      <Form.Item
        label={mode === 'create' ? 'Contraseña' : 'Contraseña (dejar vacío para no cambiar)'}
        name="password"
        rules={mode === 'create' ? [{ required: true, min: 6 }] : [{ min: 6 }]}
      >
        <Input.Password />
      </Form.Item>
      <Button
        type="primary"
        htmlType="submit"
        loading={createMutation.isPending || updateMutation.isPending}
        block
      >
        {mode === 'create' ? 'Crear' : 'Guardar'}
      </Button>
    </Form>
  );

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        {canManage && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              form.resetFields();
              setCreateOpen(true);
            }}
          >
            Nuevo usuario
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} usuarios` }}
        />
      </Card>

      <Modal title="Nuevo usuario" open={createOpen} onCancel={() => setCreateOpen(false)} footer={null}>
        {userForm('create')}
      </Modal>

      <Modal title={`Editar usuario #${editUser?.id ?? ''}`} open={!!editUser} onCancel={() => setEditUser(null)} footer={null}>
        {userForm('edit')}
      </Modal>
    </>
  );
}
