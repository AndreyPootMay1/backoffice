import { useState } from 'react';
import { Tag, App, Drawer, Descriptions, Space, Input, Button, Popconfirm, Switch, Select, Card } from 'antd';
import { CloseOutlined, SearchOutlined, StopOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { partnersApi, subsidiariesApi } from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { StatusTag } from '@/components/common/StatusTag';
import { PARTNER_STATUS, statusTag } from '@/constants/enums';
import { useHasPermission } from '@/hooks/usePermission';

interface Partner {
  id: number;
  email?: string;
  phone?: string;
  full_name?: string;
  phone_number?: string;
  folio?: string;
  documents_verified?: number;
  vehicle_verified?: number;
  stores?: { id: number; name: string }[];
  stores_csv?: string;
  active?: number;
  status_id?: number;
  status_label?: string;
  created_at?: string;
}

export default function PartnersPage() {
  // Solo oculta las acciones: el servidor exige manage_partners.
  const canManage = useHasPermission('manage_partners');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const drawerWidth = useDrawerWidth(520);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [searchName, setSearchName] = useState('');
  const [searchStore, setSearchStore] = useState('');
  const [viewRecord, setViewRecord] = useState<Partner | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['partners', page, pageSize, searchName, searchStore],
    queryFn: () => partnersApi.list({
      page,
      'per-page': pageSize,
      full_name: searchName || undefined,
      store_name: searchStore || undefined,
    }),
  });

  const inactivateMutation = useMutation({
    mutationFn: (id: number) => partnersApi.inactivate(id),
    onSuccess: () => { message.success('Inactivado'); qc.invalidateQueries({ queryKey: ['partners'] }); },
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: number) => partnersApi.reactivate(id),
    onSuccess: () => { message.success('Reactivado'); qc.invalidateQueries({ queryKey: ['partners'] }); },
  });

  const enableMutation = useMutation({
    mutationFn: (id: number) => partnersApi.enable(id),
    onSuccess: () => { message.success('Comerciante habilitado'); qc.invalidateQueries({ queryKey: ['partners'] }); qc.invalidateQueries({ queryKey: ['partner-detail'] }); },
    onError: () => message.error('Error al habilitar'),
  });

  const disableMutation = useMutation({
    mutationFn: (id: number) => partnersApi.disable(id),
    onSuccess: () => { message.success('Comerciante inhabilitado'); qc.invalidateQueries({ queryKey: ['partners'] }); qc.invalidateQueries({ queryKey: ['partner-detail'] }); },
    onError: () => message.error('Error al inhabilitar'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => partnersApi.delete(id),
    onSuccess: () => { message.success('Eliminado'); qc.invalidateQueries({ queryKey: ['partners'] }); },
  });

  const forceLogoutMutation = useMutation({
    mutationFn: (id: number) => partnersApi.forceLogout(id),
    onSuccess: () => { message.success('Sesión cerrada'); qc.invalidateQueries({ queryKey: ['partners'] }); },
    onError: () => message.error('Error al cerrar la sesión'),
  });

  const { data: detailRes } = useQuery({
    queryKey: ['partner-detail', viewRecord?.id],
    queryFn: () => partnersApi.view(viewRecord!.id),
    enabled: !!viewRecord,
  });

  const { data: allStoresRes } = useQuery({
    queryKey: ['subsidiaries-options'],
    queryFn: () => subsidiariesApi.list({ 'per-page': 200 }),
    enabled: !!viewRecord,
  });

  const flagsMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Record<string, unknown> }) => partnersApi.updateProfile(id, data),
    onSuccess: () => { message.success('Perfil actualizado'); qc.invalidateQueries({ queryKey: ['partner-detail'] }); },
    onError: () => message.error('Error al actualizar el perfil'),
  });

  const addStoreMutation = useMutation({
    mutationFn: ({ id, subsidiaryId }: { id: number; subsidiaryId: number }) => partnersApi.addSubsidiary(id, subsidiaryId),
    onSuccess: () => {
      message.success('Tienda asignada');
      qc.invalidateQueries({ queryKey: ['partner-detail'] });
      qc.invalidateQueries({ queryKey: ['partners'] });
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al asignar la tienda'),
  });

  const removeStoreMutation = useMutation({
    mutationFn: ({ id, subsidiaryId }: { id: number; subsidiaryId: number }) => partnersApi.removeSubsidiary(id, subsidiaryId),
    onSuccess: () => {
      message.success('Tienda removida');
      qc.invalidateQueries({ queryKey: ['partner-detail'] });
      qc.invalidateQueries({ queryKey: ['partners'] });
    },
    onError: () => message.error('Error al remover la tienda'),
  });

  const partners = (data?.data?.data?.items ?? []) as Partner[];
  const pagination = data?.data?.data?.pagination;
  const detail = (detailRes?.data?.data ?? viewRecord) as Partner | null;
  const allStores = (allStoresRes?.data?.data?.items ?? []) as Array<{ id: number; name: string }>;
  const assignedIds = new Set((detail?.stores ?? []).map((s) => s.id));
  const availableStoreOptions = allStores
    .filter((s) => !assignedIds.has(s.id))
    .map((s) => ({ value: s.id, label: s.name }));

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 70 },
    {
      title: 'Tiendas',
      dataIndex: 'stores_csv',
      key: 'stores_csv',
      ellipsis: true,
      render: (v: string) => v
        ? v.split(', ').map((name, i) => <Tag key={i} style={{ marginBottom: 2 }}>{name}</Tag>)
        : '—',
    },
    {
      title: 'Nombre',
      dataIndex: 'full_name',
      key: 'full_name',
      ellipsis: true,
      render: (v: string) => v || '—',
    },
    { title: 'Email', dataIndex: 'email', key: 'email', ellipsis: true },
    {
      title: 'Teléfono',
      dataIndex: 'phone_number',
      key: 'phone_number',
      render: (v: string) => v || '—',
    },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      render: (v: number) => <Tag color={v ? 'green' : 'red'}>{v ? 'Activo' : 'Inactivo'}</Tag>,
    },
    {
      title: 'Estatus',
      dataIndex: 'status_id',
      key: 'status_id',
      width: 190,
      render: (v: number, record: Partner) => {
        const def = statusTag(PARTNER_STATUS, v);
        const isHabilitado = v === 10 || v === 1;
        return (
          <Space size={4}>
            <StatusTag map={PARTNER_STATUS} value={v} />
            {isHabilitado ? (
              <Popconfirm
                title="¿Inhabilitar comerciante?"
                description="Bloqueará el inicio de sesión del comerciante."
                onConfirm={() => disableMutation.mutate(record.id)}
                okText="Sí"
                cancelText="No"
              >
                <Button size="small" danger disabled={!canManage} icon={<StopOutlined />} title={`Inhabilitar (${def.label})`} />
              </Popconfirm>
            ) : (
              <Popconfirm
                title="¿Habilitar comerciante?"
                onConfirm={() => enableMutation.mutate(record.id)}
                okText="Sí"
                cancelText="No"
              >
                <Button size="small" type="primary" ghost disabled={!canManage} icon={<CheckCircleOutlined />} title={`Habilitar (${def.label})`} />
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <>
      <ResourceTable
        exportPath="/v1/partners/export"
        exportParams={{ full_name: searchName || undefined, store_name: searchStore || undefined }}
        title="Comerciantes"
        dataSource={partners}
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
              style={{ width: 180 }}
              value={searchName}
              onChange={(e) => { setSearchName(e.target.value); setPage(1); }}
              allowClear
              size="small"
            />
            <Input
              placeholder="Buscar por tienda"
              prefix={<SearchOutlined />}
              style={{ width: 180 }}
              value={searchStore}
              onChange={(e) => { setSearchStore(e.target.value); setPage(1); }}
              allowClear
              size="small"
            />
          </Space>
        }
      />

      <Drawer title={`Comerciante: ${viewRecord?.full_name || viewRecord?.email || `#${viewRecord?.id}`}`} open={!!viewRecord} onClose={() => setViewRecord(null)} width={drawerWidth}>
        {detail && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="ID">{detail.id}</Descriptions.Item>
            <Descriptions.Item label="Nombre">{detail.full_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Folio">{detail.folio || '—'}</Descriptions.Item>
            <Descriptions.Item label="Email">{detail.email || '—'}</Descriptions.Item>
            <Descriptions.Item label="Teléfono">{detail.phone_number || detail.phone || '—'}</Descriptions.Item>
            <Descriptions.Item label="Estado">
              <Tag color={detail.active ? 'green' : 'red'}>{detail.active ? 'Activo' : 'Inactivo'}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Estatus">
              <Space>
                <StatusTag map={PARTNER_STATUS} value={detail.status_id} />
                {(detail.status_id === 10 || detail.status_id === 1) ? (
                  <Popconfirm
                    title="¿Inhabilitar comerciante?"
                    onConfirm={() => disableMutation.mutate(detail.id)}
                    okText="Sí"
                    cancelText="No"
                  >
                    <Button size="small" danger disabled={!canManage} loading={disableMutation.isPending}>Inhabilitar</Button>
                  </Popconfirm>
                ) : (
                  <Popconfirm
                    title="¿Habilitar comerciante?"
                    onConfirm={() => enableMutation.mutate(detail.id)}
                    okText="Sí"
                    cancelText="No"
                  >
                    <Button size="small" type="primary" ghost disabled={!canManage} loading={enableMutation.isPending}>Habilitar</Button>
                  </Popconfirm>
                )}
              </Space>
            </Descriptions.Item>
          </Descriptions>
        )}

        {detail && (
          <Card size="small" title="Verificación" style={{ marginTop: 12 }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                <span>Documentos verificados</span>
                <Switch
                  checked={!!detail.documents_verified}
                  disabled={!canManage}
                  onChange={(checked) => flagsMutation.mutate({ id: detail.id, data: { documents_verified: checked ? 1 : 0 } })}
                />
              </Space>
              <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                <span>Vehículo verificado</span>
                <Switch
                  checked={!!detail.vehicle_verified}
                  disabled={!canManage}
                  onChange={(checked) => flagsMutation.mutate({ id: detail.id, data: { vehicle_verified: checked ? 1 : 0 } })}
                />
              </Space>
            </Space>
          </Card>
        )}

        {detail && (
          <Card size="small" title="Tiendas asignadas" style={{ marginTop: 12 }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              {detail.stores?.length ? detail.stores.map((s) => (
                <Space key={s.id} style={{ justifyContent: 'space-between', width: '100%' }}>
                  <Tag>{s.name}</Tag>
                  <Button
                    size="small"
                    danger
                    disabled={!canManage}
                    icon={<CloseOutlined />}
                    onClick={() => removeStoreMutation.mutate({ id: detail.id, subsidiaryId: s.id })}
                  />
                </Space>
              )) : <span style={{ color: '#999' }}>Sin tiendas asignadas</span>}

              <Select
                placeholder="Asignar tienda…"
                disabled={!canManage}
                style={{ width: '100%' }}
                showSearch
                optionFilterProp="label"
                options={availableStoreOptions}
                onChange={(subsidiaryId: number) => addStoreMutation.mutate({ id: detail.id, subsidiaryId })}
              />
            </Space>
          </Card>
        )}

        {canManage && viewRecord && (
          <Popconfirm
            title="¿Cerrar la sesión de este comerciante?"
            description="Invalida sus tokens de autenticación en todos sus dispositivos."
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
    </>
  );
}
