import { useState } from 'react';
import {
  Modal, Form, Input, InputNumber, Select, Button, Tag, App, Drawer,
  Descriptions, Table, Space, Divider, Typography,
} from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  cashShiftsApi, cashMovementsApi, otherMovementsApi, subsidiariesApi,
  CashShift, CashShiftDetail,
} from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { SHIFT_STATUS, CASH_MOVEMENT_TYPE, OTHER_MOVEMENT_TYPE, statusTag } from '@/constants/enums';

interface Subsidiary {
  id: number;
  name: string;
}

const money = (v: number | null | undefined) => `$${Number(v ?? 0).toFixed(2)}`;

export default function CashShiftsPage() {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const drawerWidth = useDrawerWidth(720);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [storeFilter, setStoreFilter] = useState<number | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<number | undefined>(undefined);

  const [viewId, setViewId] = useState<number | null>(null);
  const [closeTarget, setCloseTarget] = useState<CashShift | null>(null);
  const [movementTarget, setMovementTarget] = useState<CashShift | null>(null);
  const [otherTarget, setOtherTarget] = useState<CashShift | null>(null);

  const [closeForm] = Form.useForm();
  const [movForm] = Form.useForm();
  const [otherForm] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['cash-shifts', page, pageSize, storeFilter, statusFilter],
    queryFn: () =>
      cashShiftsApi.list({
        page,
        'per-page': pageSize,
        ...(storeFilter ? { subsidiary_id: storeFilter } : {}),
        ...(statusFilter !== undefined ? { status: statusFilter } : {}),
      }),
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['cash-shift-detail', viewId],
    queryFn: () => cashShiftsApi.view(viewId as number),
    enabled: viewId != null,
  });

  const { data: storesData } = useQuery({
    queryKey: ['subsidiaries-list'],
    queryFn: () => subsidiariesApi.list({ 'per-page': 200 }),
  });

  const stores = (storesData?.data?.data?.items ?? []) as Subsidiary[];

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['cash-shifts'] });
    qc.invalidateQueries({ queryKey: ['cash-shift-detail'] });
  };

  const closeMutation = useMutation({
    mutationFn: ({ id, data: payload }: { id: number; data: unknown }) =>
      cashShiftsApi.close(id, payload),
    onSuccess: () => { message.success('Turno cerrado'); refresh(); setCloseTarget(null); closeForm.resetFields(); },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al cerrar'),
  });

  const movementMutation = useMutation({
    mutationFn: (payload: unknown) => cashMovementsApi.create(payload),
    onSuccess: () => { message.success('Movimiento registrado'); refresh(); setMovementTarget(null); movForm.resetFields(); },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al registrar'),
  });

  const otherMutation = useMutation({
    mutationFn: (payload: unknown) => otherMovementsApi.create(payload),
    onSuccess: () => { message.success('Movimiento registrado'); refresh(); setOtherTarget(null); otherForm.resetFields(); },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al registrar'),
  });

  const shifts = (data?.data?.data?.items ?? []) as CashShift[];
  const pagination = data?.data?.data?.pagination;
  const detail = detailData?.data?.data as CashShiftDetail | undefined;

  const submitClose = (values: {
    cash_on_hand: number;
    comments?: string;
    denominations?: Array<{ denomination: number; quantity: number }>;
  }) => {
    closeMutation.mutate({
      id: closeTarget!.id,
      data: {
        cash_on_hand: values.cash_on_hand,
        comments: values.comments,
        denominations: (values.denominations ?? []).filter((d) => d && d.denomination > 0),
      },
    });
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: 'Terminal', dataIndex: 'terminal_code', width: 90, render: (v: string | null) => v ?? '—' },
    { title: 'Tienda', dataIndex: 'subsidiary_id', width: 90, render: (v: number | null) => (v != null ? `#${v}` : '—') },
    { title: 'Turno', dataIndex: 'cashier_shift_id', width: 130, render: (v: string | null) => v ?? '—' },
    { title: 'Fecha', dataIndex: 'shift_date', width: 160, render: (v: string | null) => v ?? '—' },
    { title: 'Efectivo', dataIndex: 'earnings_cash', render: (v: number) => money(v) },
    { title: 'Otros pagos', dataIndex: 'earnings_non_cash', render: (v: number) => money(v) },
    { title: 'Ingresos', dataIndex: 'incomes', render: (v: number) => money(v) },
    { title: 'Egresos', dataIndex: 'expenses', render: (v: number) => money(v) },
    { title: 'Saldo', dataIndex: 'actual_balance', render: (v: number) => money(v) },
    {
      title: 'Estatus',
      dataIndex: 'status',
      render: (v: number) => {
        const t = statusTag(SHIFT_STATUS, v);
        return <Tag color={t.color}>{t.label}</Tag>;
      },
    },
  ];

  return (
    <>
      <ResourceTable
        title="Turnos y cortes de caja"
        exportPath="/v1/cash-shifts/export"
        exportParams={storeFilter ? { subsidiary_id: storeFilter } : undefined}
        dataSource={shifts}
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
        onView={(r) => setViewId(r.id)}
        extra={
          <Space>
            <Select
              allowClear
              placeholder="Tienda"
              style={{ minWidth: 180 }}
              value={storeFilter}
              onChange={(v) => { setStoreFilter(v); setPage(1); }}
              options={stores.map((s) => ({ value: s.id, label: s.name }))}
            />
            <Select
              allowClear
              placeholder="Estatus"
              style={{ minWidth: 130 }}
              value={statusFilter}
              onChange={(v) => { setStatusFilter(v); setPage(1); }}
              options={[
                { value: 1, label: 'Abierto' },
                { value: 0, label: 'Cerrado' },
              ]}
            />
          </Space>
        }
      />

      {/* Detalle del turno */}
      <Drawer
        title={detail ? `Turno #${detail.shift.id}` : 'Turno'}
        open={viewId != null}
        onClose={() => setViewId(null)}
        width={drawerWidth}
        loading={detailLoading}
      >
        {detail && (
          <>
            <Space style={{ marginBottom: 12 }}>
              {detail.shift.status === 1 && (
                <>
                  <Button icon={<PlusOutlined />} onClick={() => { setMovementTarget(detail.shift); setViewId(null); }}>
                    Movimiento
                  </Button>
                  <Button onClick={() => { setOtherTarget(detail.shift); setViewId(null); }}>
                    Otro movimiento
                  </Button>
                  <Button danger onClick={() => { setCloseTarget(detail.shift); setViewId(null); }}>
                    Cerrar turno
                  </Button>
                </>
              )}
            </Space>

            <Descriptions column={2} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Terminal">{detail.shift.terminal_code ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Turno">{detail.shift.cashier_shift_id ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Fecha">{detail.shift.shift_date ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Estatus">
                <Tag color={statusTag(SHIFT_STATUS, detail.shift.status).color}>
                  {statusTag(SHIFT_STATUS, detail.shift.status).label}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Efectivo">{money(detail.totals.earnings_cash)}</Descriptions.Item>
              <Descriptions.Item label="Otros pagos">{money(detail.totals.earnings_non_cash)}</Descriptions.Item>
              <Descriptions.Item label="Ingresos">{money(detail.totals.incomes)}</Descriptions.Item>
              <Descriptions.Item label="Egresos">{money(detail.totals.expenses)}</Descriptions.Item>
              <Descriptions.Item label="Saldo real">{money(detail.totals.actual_balance)}</Descriptions.Item>
              <Descriptions.Item label="Efectivo contado">{money(detail.shift.cash_on_hand)}</Descriptions.Item>
              <Descriptions.Item label="Diferencia">{money(detail.shift.margin)}</Descriptions.Item>
              <Descriptions.Item label="Comentarios">{detail.shift.comments ?? '—'}</Descriptions.Item>
            </Descriptions>

            <Divider orientation="left">Movimientos de efectivo</Divider>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={detail.cash_movements}
              columns={[
                {
                  title: 'Tipo',
                  dataIndex: 'movement_type',
                  render: (v: number) => {
                    const t = statusTag(CASH_MOVEMENT_TYPE, v);
                    return <Tag color={t.color}>{t.label}</Tag>;
                  },
                },
                { title: 'Monto', dataIndex: 'amount', render: (v: number) => money(v) },
                { title: 'Referencia', dataIndex: 'reference_type', render: (v: string | null) => v || '—' },
              ]}
            />

            <Divider orientation="left">Otros movimientos</Divider>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={detail.other_movements}
              columns={[
                {
                  title: 'Tipo',
                  dataIndex: 'movement_type',
                  render: (v: number) => {
                    const t = statusTag(OTHER_MOVEMENT_TYPE, v);
                    return <Tag color={t.color}>{t.label}</Tag>;
                  },
                },
                { title: 'Monto', dataIndex: 'amount', render: (v: number) => money(v) },
                { title: 'Forma de pago', dataIndex: 'payment_form', render: (v: string | null) => v || '—' },
                { title: 'Referencia', dataIndex: 'reference', render: (v: string | null) => v || '—' },
              ]}
            />

            <Divider orientation="left">Arqueo</Divider>
            <Table
              rowKey={(r) => `${r.currency_code}-${r.denomination}`}
              size="small"
              pagination={false}
              dataSource={detail.balance_sheets}
              columns={[
                { title: 'Denominación', dataIndex: 'denomination', render: (v: number) => money(v) },
                { title: 'Cantidad', dataIndex: 'quantity' },
                { title: 'Subtotal', render: (_: unknown, r) => money(r.denomination * r.quantity) },
              ]}
            />

            <Divider orientation="left">Pagos del turno</Divider>
            <Table
              rowKey="id"
              size="small"
              pagination={{ pageSize: 5 }}
              dataSource={detail.payments}
              columns={[
                { title: 'ID', dataIndex: 'id', width: 70 },
                { title: 'Monto', dataIndex: 'amount', render: (v: number) => money(v) },
                { title: 'Método', dataIndex: 'payment_method', render: (v: string | null) => v ?? '—' },
                { title: 'Estatus', dataIndex: 'pay_status', render: (v: string | null) => (v === 'approved' || v === 'paid' ? 'Pagado' : v ?? '—') },
              ]}
            />
          </>
        )}
      </Drawer>

      <Modal title="Cerrar turno" open={!!closeTarget} onCancel={() => { setCloseTarget(null); closeForm.resetFields(); }} footer={null}>
        <Form form={closeForm} layout="vertical" onFinish={submitClose} initialValues={{ denominations: [] }}>
          <Form.Item label="Efectivo contado" name="cash_on_hand" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Comentarios" name="comments">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Typography.Text type="secondary">Arqueo por denominación (opcional)</Typography.Text>
          <Form.List name="denominations">
            {(fields, { add, remove }) => (
              <>
                <div style={{ marginTop: 8 }}>
                  {fields.map((field) => (
                    <Space key={field.key} align="baseline" style={{ display: 'flex', marginBottom: 4 }}>
                      <Form.Item {...field} name={[field.name, 'denomination']} rules={[{ required: true }]} noStyle>
                        <InputNumber min={0} step={0.5} placeholder="Denominación" />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'quantity']} rules={[{ required: true }]} noStyle>
                        <InputNumber min={0} step={1} placeholder="Cantidad" />
                      </Form.Item>
                      <DeleteOutlined onClick={() => remove(field.name)} />
                    </Space>
                  ))}
                </div>
                <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />} style={{ marginTop: 8, marginBottom: 12 }}>
                  Agregar denominación
                </Button>
              </>
            )}
          </Form.List>
          <Button type="primary" htmlType="submit" loading={closeMutation.isPending} block>
            Cerrar turno
          </Button>
        </Form>
      </Modal>

      <Modal title="Registrar movimiento" open={!!movementTarget} onCancel={() => { setMovementTarget(null); movForm.resetFields(); }} footer={null}>
        <Form
          form={movForm}
          layout="vertical"
          onFinish={(values) =>
            movementMutation.mutate({
              shift_closing_id: movementTarget!.id,
              movement_type: values.movement_type,
              amount: values.amount,
              reference: values.reference,
            })
          }
        >
          <Form.Item label="Tipo" name="movement_type" initialValue={4} rules={[{ required: true }]}>
            <Select options={[{ value: 4, label: 'Ingreso' }, { value: 3, label: 'Egreso' }]} />
          </Form.Item>
          <Form.Item label="Monto" name="amount" rules={[{ required: true }]}>
            <InputNumber min={0.01} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Referencia" name="reference">
            <Input />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={movementMutation.isPending} block>
            Registrar
          </Button>
        </Form>
      </Modal>

      <Modal title="Registrar otro movimiento" open={!!otherTarget} onCancel={() => { setOtherTarget(null); otherForm.resetFields(); }} footer={null}>
        <Form
          form={otherForm}
          layout="vertical"
          onFinish={(values) =>
            otherMutation.mutate({
              shift_closing_id: otherTarget!.id,
              movement_type: values.movement_type,
              amount: values.amount,
              payment_form: values.payment_form,
              reference: values.reference,
              account: values.account,
            })
          }
        >
          <Form.Item label="Tipo" name="movement_type" initialValue={2} rules={[{ required: true }]}>
            <Select options={[{ value: 1, label: 'Ingreso' }, { value: 2, label: 'Egreso' }]} />
          </Form.Item>
          <Form.Item label="Monto" name="amount" rules={[{ required: true }]}>
            <InputNumber min={0.01} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Forma de pago (SAT)" name="payment_form" initialValue="01">
            <Input placeholder="01" />
          </Form.Item>
          <Form.Item label="Referencia" name="reference">
            <Input />
          </Form.Item>
          <Form.Item label="Cuenta" name="account">
            <Input />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={otherMutation.isPending} block>
            Registrar
          </Button>
        </Form>
      </Modal>
    </>
  );
}
