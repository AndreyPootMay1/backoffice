import { useEffect, useState } from 'react';
import {
  Alert, App, Button, Card, Checkbox, Col, Form, Input, InputNumber, Modal, Popconfirm, Row,
  Select, Space, Switch, Table, Tag, TimePicker, Typography,
} from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs, { type Dayjs } from 'dayjs';
import {
  demandApi, type DemandHistoryItem, type DemandLevelRule, type DemandRule, type PeakWindow,
} from '@/api/demand';
import { useHasPermission } from '@/hooks/usePermission';

const { Title, Text } = Typography;

const LEVEL_COLORS = ['green', 'gold', 'orange', 'red', 'volcano', 'magenta'];
const DAY_OPTIONS = [
  { value: '1', label: 'Lunes' }, { value: '2', label: 'Martes' }, { value: '3', label: 'Miércoles' },
  { value: '4', label: 'Jueves' }, { value: '5', label: 'Viernes' }, { value: '6', label: 'Sábado' },
  { value: '7', label: 'Domingo' },
];
const DAY_SHORT: Record<string, string> = { '1': 'Lun', '2': 'Mar', '3': 'Mié', '4': 'Jue', '5': 'Vie', '6': 'Sáb', '7': 'Dom' };
const SOURCE_LABELS: Record<string, string> = { manual: 'Manual', auto: 'Automático', system: 'Sistema' };

type ApiErr = { response?: { data?: { message?: string; errors?: Record<string, string[] | string> } } };

const errorText = (err: ApiErr, fallback: string): string => {
  const d = err?.response?.data;
  const fields = d?.errors ? Object.values(d.errors).flat().join(' ') : '';
  return [d?.message, fields].filter(Boolean).join(' ') || fallback;
};

const fmtTs = (ts: number | null | undefined) => (ts ? dayjs.unix(ts).format('DD/MM/YYYY HH:mm') : '—');

// ─── Campos de reglas agrupados ──────────────────────────────────────────────
type FieldDef = { name: keyof DemandRule; label: string; kind: 'int' | 'num' | 'bool' | 'nullable' | 'rain' };
const RULE_GROUPS: { title: string; fields: FieldDef[] }[] = [
  {
    title: 'Tiempos de ruta',
    fields: [
      { name: 'km_minutes', label: 'Minutos por km', kind: 'num' },
      { name: 'rain_extra_km_minutes', label: 'Minutos extra por km con lluvia', kind: 'num' },
      { name: 'rain_min_intensity', label: 'Lluvia mínima que aplica el extra', kind: 'rain' },
      { name: 'slack_minutes', label: 'Holgura (min)', kind: 'num' },
      { name: 'peak_extra_minutes', label: 'Minutos extra en hora pico', kind: 'num' },
      { name: 'prev_stops_counted', label: 'Paradas previas contadas', kind: 'int' },
      { name: 'max_pickup_minutes', label: 'Máx. minutos para recoger', kind: 'nullable' },
    ],
  },
  {
    title: 'Capacidad del repartidor',
    fields: [
      { name: 'max_orders', label: 'Máx. pedidos simultáneos', kind: 'int' },
      { name: 'max_orders_same_store', label: 'Máx. pedidos de la misma tienda', kind: 'int' },
      { name: 'max_mixed_stores', label: 'Máx. tiendas mezcladas', kind: 'int' },
      { name: 'require_pickup_before_next', label: 'Recoger antes del siguiente pedido', kind: 'bool' },
    ],
  },
  {
    title: 'Asignación',
    fields: [
      { name: 'assign_when_remaining_minutes', label: 'Asignar cuando falten (min)', kind: 'nullable' },
      { name: 'assign_on_arrival_at_customer', label: 'Asignar al llegar con el cliente', kind: 'bool' },
      { name: 'store_preference', label: 'Preferir repartidores de la tienda', kind: 'bool' },
      { name: 'transfer_only', label: 'Solo transferencias', kind: 'bool' },
      { name: 'low_priority_blocked', label: 'Bloquear tiendas de prioridad baja', kind: 'bool' },
    ],
  },
  {
    title: 'Cancelación y tienda',
    fields: [
      { name: 'non_cancellable', label: 'Pedidos no cancelables', kind: 'bool' },
      { name: 'cancellation_fee', label: 'Cargo por cancelar', kind: 'num' },
      { name: 'store_must_accept', label: 'La tienda debe aceptar', kind: 'bool' },
      { name: 'store_accept_seconds', label: 'Segundos para aceptar', kind: 'int' },
    ],
  },
];

function RuleModal({
  row, rainLabels, onClose,
}: { row: DemandLevelRule | null; rainLabels: Record<string, string>; onClose: () => void }) {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm();

  useEffect(() => {
    if (row?.rule) form.setFieldsValue(row.rule);
  }, [row, form]);

  const mutation = useMutation({
    mutationFn: (values: Partial<DemandRule>) => demandApi.updateRule(row!.rule!.id, values),
    onSuccess: () => {
      message.success('Reglas actualizadas');
      qc.invalidateQueries({ queryKey: ['demand-rules'] });
      qc.invalidateQueries({ queryKey: ['demand-state'] });
      onClose();
    },
    onError: (err: ApiErr) => {
      const errors = err?.response?.data?.errors;
      if (errors) {
        form.setFields(
          Object.entries(errors).map(([name, e]) => ({ name, errors: Array.isArray(e) ? e : [e] })),
        );
      }
      message.error(errorText(err, 'Error al guardar las reglas'));
    },
  });

  const renderInput = (f: FieldDef) => {
    switch (f.kind) {
      case 'bool':
        return <Switch />;
      case 'nullable':
        return <InputNumber min={0} style={{ width: '100%' }} placeholder="Sin tope" />;
      case 'int':
        return <InputNumber min={0} precision={0} style={{ width: '100%' }} />;
      case 'rain':
        return <Select options={Object.entries(rainLabels).map(([value, label]) => ({ value, label }))} />;
      default:
        return <InputNumber min={0} step={0.5} style={{ width: '100%' }} />;
    }
  };

  return (
    <Modal
      title={`Reglas: ${row?.name ?? ''}`}
      open={!!row}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Guardar"
      cancelText="Cancelar"
      confirmLoading={mutation.isPending}
      width={720}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={row?.rule ?? undefined}
        onFinish={(v) => {
          const payload: Record<string, unknown> = {};
          RULE_GROUPS.flatMap((g) => g.fields).forEach((f) => {
            const val = v[f.name];
            payload[f.name] = f.kind === 'bool' ? (val ? 1 : 0) : val ?? null;
          });
          mutation.mutate(payload as Partial<DemandRule>);
        }}
      >
        {RULE_GROUPS.map((g) => (
          <Card key={g.title} size="small" title={g.title} style={{ marginBottom: 12 }}>
            <Row gutter={12}>
              {g.fields.map((f) => (
                <Col xs={24} md={12} key={f.name}>
                  <Form.Item
                    label={f.label}
                    name={f.name}
                    valuePropName={f.kind === 'bool' ? 'checked' : 'value'}
                    getValueProps={f.kind === 'bool' ? (v) => ({ checked: !!v }) : undefined}
                    extra={f.kind === 'nullable' ? 'Vacío = Sin tope' : undefined}
                    dependencies={f.name === 'max_orders_same_store' ? ['max_orders'] : undefined}
                    rules={
                      f.name === 'max_orders_same_store'
                        ? [({ getFieldValue }) => ({
                            validator: (_, value) =>
                              value == null || value >= (getFieldValue('max_orders') ?? 0)
                                ? Promise.resolve()
                                : Promise.reject(new Error('Debe ser mayor o igual a «Máx. pedidos simultáneos»')),
                          })]
                        : undefined
                    }
                  >
                    {renderInput(f)}
                  </Form.Item>
                </Col>
              ))}
            </Row>
          </Card>
        ))}
      </Form>
    </Modal>
  );
}

function PeakWindowModal({ record, open, onClose }: { record: PeakWindow | null; open: boolean; onClose: () => void }) {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<{ days: string[]; range: [Dayjs, Dayjs] }>();

  useEffect(() => {
    if (!open) return;
    if (record) {
      form.setFieldsValue({
        days: record.days.split(',').filter(Boolean),
        range: [dayjs(record.start_time, 'HH:mm:ss'), dayjs(record.end_time, 'HH:mm:ss')],
      });
    } else {
      form.resetFields();
    }
  }, [open, record, form]);

  const mutation = useMutation({
    mutationFn: (payload: { days: string; start_time: string; end_time: string }) =>
      record ? demandApi.updatePeakWindow(record.id, payload) : demandApi.createPeakWindow(payload),
    onSuccess: () => {
      message.success(record ? 'Hora pico actualizada' : 'Hora pico creada');
      qc.invalidateQueries({ queryKey: ['demand-peak-windows'] });
      qc.invalidateQueries({ queryKey: ['demand-state'] });
      onClose();
    },
    onError: (err: ApiErr) => message.error(errorText(err, 'Error al guardar la hora pico')),
  });

  return (
    <Modal
      title={record ? 'Editar hora pico' : 'Nueva hora pico'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Guardar"
      cancelText="Cancelar"
      confirmLoading={mutation.isPending}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={(v) =>
          mutation.mutate({
            days: [...v.days].sort().join(','),
            start_time: v.range[0].format('HH:mm:ss'),
            end_time: v.range[1].format('HH:mm:ss'),
          })
        }
      >
        <Form.Item label="Días" name="days" rules={[{ required: true, message: 'Selecciona al menos un día' }]}>
          <Checkbox.Group options={DAY_OPTIONS} />
        </Form.Item>
        <Form.Item label="Horario" name="range" rules={[{ required: true, message: 'Indica el horario' }]}>
          <TimePicker.RangePicker format="HH:mm" minuteStep={5} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function DemandPage() {
  // Solo oculta las acciones: el servidor exige manage_settings.
  const canManage = useHasPermission('manage_settings');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<{ level: string; rain_intensity: string; notes?: string }>();
  const [ruleRow, setRuleRow] = useState<DemandLevelRule | null>(null);
  const [windowModal, setWindowModal] = useState<{ open: boolean; record: PeakWindow | null }>({ open: false, record: null });

  const stateQ = useQuery({ queryKey: ['demand-state'], queryFn: () => demandApi.state() });
  const rulesQ = useQuery({ queryKey: ['demand-rules'], queryFn: () => demandApi.rules() });
  const windowsQ = useQuery({ queryKey: ['demand-peak-windows'], queryFn: () => demandApi.peakWindows() });
  const historyQ = useQuery({ queryKey: ['demand-history'], queryFn: () => demandApi.history() });

  const state = stateQ.data?.data?.data;
  const rules = rulesQ.data?.data?.data?.rules ?? [];
  const windows = windowsQ.data?.data?.data ?? [];
  const history = historyQ.data?.data?.data ?? [];

  const levelCodes = Object.keys(state?.level_labels ?? {});
  const levelColor = (code?: string | null) => {
    const i = code ? levelCodes.indexOf(code) : -1;
    return LEVEL_COLORS[(i < 0 ? 0 : i) % LEVEL_COLORS.length];
  };
  const rainLabels = state?.rain_labels ?? rulesQ.data?.data?.data?.rain_labels ?? {};
  const levelLabel = (code?: string | null, fallback?: string | null) =>
    (code && state?.level_labels?.[code]) || fallback || code || '—';

  useEffect(() => {
    if (state) form.setFieldsValue({ level: state.level, rain_intensity: state.rain_intensity, notes: undefined });
  }, [state, form]);

  const setStateMutation = useMutation({
    mutationFn: (v: { level: string; rain_intensity: string; notes?: string }) =>
      demandApi.setState({ ...v, notes: v.notes?.trim() || undefined }),
    onSuccess: (res) => {
      message.success(res.data.data.changed ? 'Nivel de demanda actualizado' : 'Sin cambios: ya estaba vigente');
      qc.invalidateQueries({ queryKey: ['demand-state'] });
      qc.invalidateQueries({ queryKey: ['demand-history'] });
    },
    onError: (err: ApiErr) => message.error(errorText(err, 'Error al aplicar el nivel')),
  });

  const deleteWindowMutation = useMutation({
    mutationFn: (id: number) => demandApi.deletePeakWindow(id),
    onSuccess: () => {
      message.success('Hora pico desactivada');
      qc.invalidateQueries({ queryKey: ['demand-peak-windows'] });
      qc.invalidateQueries({ queryKey: ['demand-state'] });
    },
    onError: (err: ApiErr) => message.error(errorText(err, 'Error al desactivar')),
  });

  const yesNo = (v: unknown) => (v ? 'Sí' : 'No');
  const cap = (v: number | null | undefined) => (v == null ? 'Sin tope' : v);

  return (
    <>
      <Title level={3}>Demanda</Title>

      <Card title="Nivel vigente" loading={stateQ.isLoading} style={{ marginBottom: 16 }}>
        {state && (
          <>
            <Space size="large" wrap style={{ marginBottom: 16 }}>
              <Tag color={levelColor(state.level)} style={{ fontSize: 16, padding: '4px 12px' }}>
                {levelLabel(state.level, state.name)}
              </Tag>
              <span>Lluvia: <b>{rainLabels[state.rain_intensity] ?? state.rain_intensity}</b></span>
              <span>Hora pico: {state.is_peak ? <Tag color="red">Sí</Tag> : <Tag>No</Tag>}</span>
              <span>Desde: <b>{fmtTs(state.since)}</b></span>
              <span>Origen: <b>{SOURCE_LABELS[state.source] ?? state.source}</b>{state.set_by ? ` (usuario #${state.set_by})` : ''}</span>
              {state.notes && <Text type="secondary">Notas: {state.notes}</Text>}
            </Space>

            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              message="Por ahora la asignación de pedidos aún no usa el nivel de demanda. El cambio queda registrado pero no altera el comportamiento."
            />

            <Form form={form} layout="inline" disabled={!canManage} onFinish={() => undefined} style={{ rowGap: 12 }}>
              <Form.Item label="Nivel" name="level" rules={[{ required: true }]}>
                <Select
                  style={{ width: 180 }}
                  options={Object.entries(state.level_labels).map(([value, label]) => ({ value, label }))}
                />
              </Form.Item>
              <Form.Item label="Lluvia" name="rain_intensity" rules={[{ required: true }]}>
                <Select
                  style={{ width: 160 }}
                  options={Object.entries(rainLabels).map(([value, label]) => ({ value, label }))}
                />
              </Form.Item>
              <Form.Item label="Notas" name="notes">
                <Input style={{ width: 260 }} maxLength={255} placeholder="Motivo (opcional)" />
              </Form.Item>
              {canManage && (
                <Form.Item>
                  <Popconfirm
                    title="¿Aplicar el nivel de demanda?"
                    description="Se registrará el cambio. Por ahora la asignación aún no usa el nivel."
                    okText="Aplicar"
                    cancelText="Cancelar"
                    onConfirm={() => setStateMutation.mutate(form.getFieldsValue())}
                  >
                    <Button type="primary" loading={setStateMutation.isPending}>Aplicar</Button>
                  </Popconfirm>
                </Form.Item>
              )}
            </Form>
          </>
        )}
      </Card>

      <Card title="Reglas por nivel" style={{ marginBottom: 16 }}>
        <Table<DemandLevelRule>
          rowKey="level"
          size="small"
          loading={rulesQ.isLoading}
          dataSource={rules}
          pagination={false}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: 'Nivel', render: (_, r) => <Tag color={levelColor(r.level)}>{r.name}</Tag> },
            { title: 'Máx. pedidos', render: (_, r) => r.rule?.max_orders },
            { title: 'Misma tienda', render: (_, r) => r.rule?.max_orders_same_store },
            { title: 'Tiendas mezcladas', render: (_, r) => r.rule?.max_mixed_stores },
            { title: 'Máx. recogida (min)', render: (_, r) => cap(r.rule?.max_pickup_minutes) },
            { title: 'Asignar a (min)', render: (_, r) => cap(r.rule?.assign_when_remaining_minutes) },
            { title: 'Min/km', render: (_, r) => r.rule?.km_minutes },
            { title: 'No cancelable', render: (_, r) => yesNo(r.rule?.non_cancellable) },
            { title: 'Cargo cancelación', render: (_, r) => r.rule?.cancellation_fee },
            { title: 'Tienda acepta', render: (_, r) => yesNo(r.rule?.store_must_accept) },
            ...(canManage ? [{
              title: 'Acciones',
              fixed: 'right' as const,
              render: (_: unknown, r: DemandLevelRule) => (
                <Button size="small" icon={<EditOutlined />} disabled={!r.rule} onClick={() => setRuleRow(r)}>
                  Editar
                </Button>
              ),
            }] : []),
          ]}
        />
      </Card>

      <Card
        title="Horas pico"
        style={{ marginBottom: 16 }}
        extra={canManage ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setWindowModal({ open: true, record: null })}>
            Nueva hora pico
          </Button>
        ) : undefined}
      >
        <Table<PeakWindow>
          rowKey="id"
          size="small"
          loading={windowsQ.isLoading}
          dataSource={windows}
          pagination={false}
          columns={[
            {
              title: 'Días',
              render: (_, r) => r.days.split(',').filter(Boolean).map((d) => <Tag key={d}>{DAY_SHORT[d] ?? d}</Tag>),
            },
            { title: 'Inicio', render: (_, r) => r.start_time.slice(0, 5) },
            { title: 'Fin', render: (_, r) => r.end_time.slice(0, 5) },
            ...(canManage ? [{
              title: 'Acciones',
              render: (_: unknown, r: PeakWindow) => (
                <Space>
                  <Button size="small" icon={<EditOutlined />} onClick={() => setWindowModal({ open: true, record: r })}>
                    Editar
                  </Button>
                  <Popconfirm
                    title="¿Desactivar esta hora pico?"
                    okText="Desactivar"
                    cancelText="Cancelar"
                    onConfirm={() => deleteWindowMutation.mutate(r.id)}
                  >
                    <Button size="small" danger>Desactivar</Button>
                  </Popconfirm>
                </Space>
              ),
            }] : []),
          ]}
        />
      </Card>

      <Card title="Historial de cambios">
        <Table<DemandHistoryItem>
          rowKey="id"
          size="small"
          loading={historyQ.isLoading}
          dataSource={history}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: 'Nivel', render: (_, r) => <Tag color={levelColor(r.level)}>{levelLabel(r.level, r.name)}</Tag> },
            { title: 'Lluvia', render: (_, r) => rainLabels[r.rain_intensity] ?? r.rain_intensity },
            { title: 'Origen', render: (_, r) => SOURCE_LABELS[r.source] ?? r.source },
            { title: 'Usuario', render: (_, r) => (r.set_by ? `#${r.set_by}` : '—') },
            { title: 'Desde', render: (_, r) => fmtTs(r.starts_at) },
            { title: 'Hasta', render: (_, r) => (r.ends_at ? fmtTs(r.ends_at) : <Tag color="blue">Vigente</Tag>) },
            { title: 'Notas', dataIndex: 'notes', render: (v: string | null) => v ?? '—' },
          ]}
        />
      </Card>

      <RuleModal row={ruleRow} rainLabels={rainLabels} onClose={() => setRuleRow(null)} />
      <PeakWindowModal
        open={windowModal.open}
        record={windowModal.record}
        onClose={() => setWindowModal({ open: false, record: null })}
      />
    </>
  );
}
