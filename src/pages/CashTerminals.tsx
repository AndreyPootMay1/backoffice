import { useState } from 'react';
import {
  Modal, Form, Input, Select, Button, Tag, App, Drawer, Descriptions,
} from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cashTerminalsApi, subsidiariesApi, CashTerminal } from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { CASH_TERMINAL_ACTIVE, RESTART_FOLIO_EVERY, statusTag } from '@/constants/enums';

interface Subsidiary {
  id: number;
  name: string;
}

export default function CashTerminalsPage() {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const drawerWidth = useDrawerWidth();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [storeFilter, setStoreFilter] = useState<number | undefined>(undefined);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CashTerminal | null>(null);
  const [viewRecord, setViewRecord] = useState<CashTerminal | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['cash-terminals', page, pageSize, storeFilter],
    queryFn: () =>
      cashTerminalsApi.list({
        page,
        'per-page': pageSize,
        ...(storeFilter ? { subsidiary_id: storeFilter } : {}),
      }),
  });

  const { data: storesData } = useQuery({
    queryKey: ['subsidiaries-list'],
    queryFn: () => subsidiariesApi.list({ 'per-page': 200 }),
  });

  const stores = (storesData?.data?.data?.items ?? []) as Subsidiary[];

  const saveMutation = useMutation({
    mutationFn: (values: Partial<CashTerminal>) =>
      editing ? cashTerminalsApi.update(editing.id, values) : cashTerminalsApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Terminal actualizada' : 'Terminal creada');
      qc.invalidateQueries({ queryKey: ['cash-terminals'] });
      closeModal();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al guardar'),
  });

  const inactivateMutation = useMutation({
    mutationFn: (id: number) => cashTerminalsApi.inactivate(id),
    onSuccess: () => {
      message.success('Terminal inactivada');
      qc.invalidateQueries({ queryKey: ['cash-terminals'] });
    },
    onError: () => message.error('Error al inactivar'),
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: number) => cashTerminalsApi.reactivate(id),
    onSuccess: () => {
      message.success('Terminal reactivada');
      qc.invalidateQueries({ queryKey: ['cash-terminals'] });
    },
    onError: () => message.error('Error al reactivar'),
  });

  const openModal = (record?: CashTerminal) => {
    setEditing(record ?? null);
    setModalOpen(true);
    form.resetFields();
    if (record) {
      form.setFieldsValue(record);
    } else {
      form.setFieldsValue({ restart_folio_every: 1, subsidiary_id: storeFilter });
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    form.resetFields();
  };

  const terminals = (data?.data?.data?.items ?? []) as CashTerminal[];
  const pagination = data?.data?.data?.pagination;

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: 'Código', dataIndex: 'terminal_code', width: 100 },
    { title: 'Tienda', dataIndex: 'subsidiary_id', render: (v: number) => `#${v}` },
    { title: 'Nombre', dataIndex: 'terminal_name', render: (v: string | null) => v || '—' },
    {
      title: 'Reinicio folio',
      dataIndex: 'restart_folio_every',
      render: (v: number) => {
        const t = statusTag(RESTART_FOLIO_EVERY, v);
        return <Tag color={t.color}>{t.label}</Tag>;
      },
    },
    { title: 'Turno actual', dataIndex: 'actual_cashier_shift', width: 110 },
    {
      title: 'Estatus',
      dataIndex: 'active',
      render: (v: number) => {
        const t = statusTag(CASH_TERMINAL_ACTIVE, v);
        return <Tag color={t.color}>{t.label}</Tag>;
      },
    },
  ];

  return (
    <>
      <ResourceTable
        title="Terminales de caja"
        exportPath="/v1/cash-terminals/export"
        dataSource={terminals}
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
        onCreate={() => openModal()}
        createLabel="Nueva terminal"
        onEdit={(r) => openModal(r)}
        onInactivate={(id) => inactivateMutation.mutate(id)}
        onReactivate={(id) => reactivateMutation.mutate(id)}
        onView={(r) => setViewRecord(r)}
        extra={
          <Select
            allowClear
            placeholder="Filtrar por tienda"
            style={{ minWidth: 200 }}
            value={storeFilter}
            onChange={(v) => { setStoreFilter(v); setPage(1); }}
            options={stores.map((s) => ({ value: s.id, label: s.name }))}
          />
        }
      />

      <Modal
        title={editing ? `Terminal #${editing.id}` : 'Nueva terminal'}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          {!editing && (
            <Form.Item label="Tienda" name="subsidiary_id" rules={[{ required: true }]}>
              <Select
                showSearch
                optionFilterProp="label"
                options={stores.map((s) => ({ value: s.id, label: s.name }))}
              />
            </Form.Item>
          )}
          <Form.Item label="Nombre de la terminal" name="terminal_name">
            <Input placeholder="Caja principal" />
          </Form.Item>
          <Form.Item label="Reinicio de folio" name="restart_folio_every" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 1, label: 'Mensual' },
                { value: 2, label: 'Anual' },
              ]}
            />
          </Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            loading={saveMutation.isPending}
            block
          >
            Guardar
          </Button>
        </Form>
      </Modal>

      <Drawer
        title={`Terminal #${viewRecord?.id ?? ''}`}
        open={!!viewRecord}
        onClose={() => setViewRecord(null)}
        width={drawerWidth}
      >
        {viewRecord && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="ID">{viewRecord.id}</Descriptions.Item>
            <Descriptions.Item label="Código">{viewRecord.terminal_code}</Descriptions.Item>
            <Descriptions.Item label="Tienda">#{viewRecord.subsidiary_id}</Descriptions.Item>
            <Descriptions.Item label="Nombre">{viewRecord.terminal_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Reinicio folio">
              {statusTag(RESTART_FOLIO_EVERY, viewRecord.restart_folio_every ?? 1).label}
            </Descriptions.Item>
            <Descriptions.Item label="Turno actual">{viewRecord.actual_cashier_shift ?? 0}</Descriptions.Item>
            <Descriptions.Item label="ID turno">{viewRecord.cashier_shift_id ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Estatus">
              {statusTag(CASH_TERMINAL_ACTIVE, viewRecord.active).label}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </>
  );
}
