import { useState } from 'react';
import type { Dayjs } from 'dayjs';
import { Card, Tabs, Table, Tag, Button, Space, App, Select, Popconfirm, Statistic, Row, Col, Tooltip, Modal, Descriptions, Input, DatePicker } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DeleteOutlined, ReloadOutlined, EyeOutlined } from '@ant-design/icons';
import { logsApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

const LEVEL_COLORS: Record<string, string> = {
  error: '#ff4d4f',
  warning: '#fa8c16',
  info: '#ec4899',
  trace: '#8c8c8c',
  profile: '#722ed1',
};

interface LogEntry {
  timestamp: string;
  ip: string;
  user: string;
  session: string;
  level: string;
  category: string;
  body: string;
}

function parseBodyParts(body: string): { text: string; isJson: boolean; jsonPretty: string } {
  const trimmed = body.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      return { text: trimmed, isJson: true, jsonPretty: JSON.stringify(parsed, null, 2) };
    } catch {
      // not valid JSON despite looking like it
    }
  }
  return { text: body, isJson: false, jsonPretty: body };
}

const PAGE_SIZE = 50;

function LogsTab({ app }: { app: string; }) {
  // Solo oculta el botón: el servidor exige flush_logs.
  const canFlush = useHasPermission('flush_logs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [levelFilter, setLevelFilter] = useState<string[]>([]);
  const [viewEntry, setViewEntry] = useState<LogEntry | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);

  const from = range?.[0]?.format('YYYY-MM-DD HH:mm:ss');
  const to = range?.[1]?.format('YYYY-MM-DD HH:mm:ss');
  const queryKey = ['logs', app, page, levelFilter, search, category, from, to];

  const { data, isLoading, isFetching } = useQuery({
    queryKey,
    queryFn: () => logsApi.list(app, {
      page,
      'per-page': PAGE_SIZE,
      levels: levelFilter.length ? levelFilter : undefined,
      q: search || undefined,
      category: category || undefined,
      from,
      to,
    }),
  });

  const flushMutation = useMutation({
    mutationFn: () => logsApi.flush(app),
    onSuccess: () => {
      message.success('Log vaciado');
      qc.invalidateQueries({ queryKey: ['logs', app] });
    },
    onError: () => message.error('Error al vaciar el log'),
  });

  const payload = data?.data?.data as Record<string, unknown> | undefined;
  const entries = (payload?.entries ?? []) as LogEntry[];
  const counts = (payload?.counts ?? {}) as Record<string, number>;
  const total = (payload?.total ?? 0) as number;
  const fileSizeHuman = (payload?.fileSizeHuman ?? '0 B') as string;
  const categories = (payload?.categories ?? []) as { name: string; count: number }[];

  const viewBody = viewEntry ? parseBodyParts(viewEntry.body) : null;

  const columns = [
    {
      title: 'Fecha',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 170,
      render: (v: string) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{v}</span>,
    },
    {
      title: 'Nivel',
      dataIndex: 'level',
      key: 'level',
      width: 80,
      render: (v: string) => (
        <Tag color={LEVEL_COLORS[v] ?? 'default'} style={{ textTransform: 'uppercase', fontSize: 11 }}>
          {v}
        </Tag>
      ),
    },
    {
      title: 'Categoría',
      dataIndex: 'category',
      key: 'category',
      width: 180,
      ellipsis: true,
      render: (v: string) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{v}</span>,
    },
    {
      title: 'IP',
      dataIndex: 'ip',
      key: 'ip',
      width: 130,
      render: (v: string) => v || '—',
    },
    {
      title: 'Usuario',
      dataIndex: 'user',
      key: 'user',
      width: 100,
      render: (v: string) => v || '—',
    },
    {
      title: 'Mensaje',
      dataIndex: 'body',
      key: 'body',
      ellipsis: true,
      render: (v: string) => (
        <Tooltip title={v.length > 200 ? v : undefined}>
          <span style={{ fontFamily: 'monospace', fontSize: 12, whiteSpace: 'pre-wrap' }}>
            {v.length > 200 ? `${v.slice(0, 200)}…` : v}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 50,
      render: (_: unknown, record: LogEntry) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => setViewEntry(record)} />
      ),
    },
  ];

  return (
    <>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Tamaño" value={fileSizeHuman} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Total entradas" value={total} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Error"
              value={counts.error ?? 0}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Warning"
              value={counts.warning ?? 0}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
      </Row>

      <Space wrap style={{ marginBottom: 12 }}>
        <Select
          mode="multiple"
          placeholder="Filtrar por nivel"
          style={{ minWidth: 220 }}
          size="small"
          value={levelFilter}
          onChange={(v) => { setLevelFilter(v); setPage(1); }}
          allowClear
          options={[
            { value: 'error', label: 'Error' },
            { value: 'warning', label: 'Warning' },
            { value: 'info', label: 'Info' },
            { value: 'trace', label: 'Trace' },
            { value: 'profile', label: 'Profile' },
          ]}
        />
        <Input.Search
          placeholder="Buscar en el mensaje (p. ej. FCM, token, SQLSTATE)"
          size="small"
          allowClear
          style={{ width: 300 }}
          onSearch={(v) => { setSearch(v.trim()); setPage(1); }}
        />
        <Select
          showSearch
          allowClear
          placeholder="Categoría"
          size="small"
          style={{ minWidth: 240 }}
          value={category || undefined}
          onChange={(v) => { setCategory(v ?? ''); setPage(1); }}
          options={categories.map((c) => ({ value: c.name, label: `${c.name} (${c.count})` }))}
        />
        <DatePicker.RangePicker
          showTime
          size="small"
          value={range as [Dayjs, Dayjs] | null}
          onChange={(v) => { setRange(v as [Dayjs | null, Dayjs | null] | null); setPage(1); }}
        />
        <Button
          size="small"
          onClick={() => { setSearch('FCM'); setPage(1); }}
        >
          Errores de FCM
        </Button>
        <Button
          icon={<ReloadOutlined />}
          size="small"
          onClick={() => qc.invalidateQueries({ queryKey: ['logs', app] })}
        >
          Recargar
        </Button>
        {canFlush && (
          <Popconfirm
            title="¿Vaciar archivo de log?"
            description="Esta acción no se puede deshacer."
            onConfirm={() => flushMutation.mutate()}
          >
            <Button icon={<DeleteOutlined />} size="small" danger loading={flushMutation.isPending}>
              Vaciar log
            </Button>
          </Popconfirm>
        )}
      </Space>

      <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={entries}
          columns={columns}
          rowKey={(r) => `${r.timestamp}-${r.level}-${r.category}-${r.body.length}-${r.body.slice(0, 24)}`}
          loading={isLoading || isFetching}
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total,
            onChange: (p) => setPage(p),
            showTotal: (t) => `${t} entradas`,
          }}
        />
      </Card>

      <Modal
        title={`Log: ${viewEntry?.level?.toUpperCase()} — ${viewEntry?.category ?? ''}`}
        open={!!viewEntry}
        onCancel={() => setViewEntry(null)}
        footer={<Button onClick={() => setViewEntry(null)}>Cerrar</Button>}
        width={800}
      >
        {viewEntry && (
          <>
            <Descriptions column={2} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Fecha">{viewEntry.timestamp}</Descriptions.Item>
              <Descriptions.Item label="Nivel">
                <Tag color={LEVEL_COLORS[viewEntry.level] ?? 'default'}>{viewEntry.level}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Categoría" span={2}>{viewEntry.category}</Descriptions.Item>
              <Descriptions.Item label="IP">{viewEntry.ip || '—'}</Descriptions.Item>
              <Descriptions.Item label="Usuario">{viewEntry.user || '—'}</Descriptions.Item>
              <Descriptions.Item label="Sesión" span={2}>{viewEntry.session || '—'}</Descriptions.Item>
            </Descriptions>
            <pre style={{
              background: '#f5f5f5',
              padding: 12,
              borderRadius: 6,
              fontSize: 12,
              fontFamily: 'monospace',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              maxHeight: 400,
              overflow: 'auto',
              margin: 0,
              border: '1px solid #d9d9d9',
            }}>
              {viewBody?.isJson ? viewBody.jsonPretty : viewEntry.body}
            </pre>
          </>
        )}
      </Modal>
    </>
  );
}

function queueLineTone(line: string): string {
  const l = line.toLowerCase();
  if (l.includes('error') || l.includes('fail')) return '#ff4d4f';
  if (l.includes('warning')) return '#fa8c16';
  if (l.includes('done')) return '#389e0d';
  if (l.includes('started')) return '#ec4899';
  if (l.includes('worker is started')) return '#722ed1';
  if (l.includes('worker is stopped')) return '#8c8c8c';
  if (l.includes('reserved') || l.includes('processing')) return '#13c2c2';
  return '#333333';
}

function QueueLogTab() {
  // Solo oculta el botón: el servidor exige flush_logs.
  const canFlush = useHasPermission('flush_logs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [tail, setTail] = useState(500);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['queue-log', tail],
    queryFn: () => logsApi.queue(tail),
    refetchInterval: 15_000,
  });

  const flushMutation = useMutation({
    mutationFn: () => logsApi.flushQueue(),
    onSuccess: () => {
      message.success('Log de la cola vaciado');
      qc.invalidateQueries({ queryKey: ['queue-log'] });
    },
    onError: () => message.error('Error al vaciar el log de la cola'),
  });

  const payload = data?.data?.data as Record<string, unknown> | undefined;
  const lines = (payload?.lines ?? []) as string[];
  const total = (payload?.total ?? 0) as number;
  const fileSizeHuman = (payload?.fileSizeHuman ?? '0 B') as string;
  const fileExists = (payload?.fileExists ?? false) as boolean;

  return (
    <>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Tamaño" value={fileSizeHuman} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Líneas en archivo" value={total} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Último→actual" value={lines.length} suffix="líneas mostradas" />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Cron"
              value={fileExists ? 'Ejecutando' : 'Sin archivo'}
              valueStyle={{ color: fileExists ? '#389e0d' : '#fa8c16' }}
            />
          </Card>
        </Col>
      </Row>

      <Space style={{ marginBottom: 12 }}>
        <span style={{ fontSize: 12, color: '#888' }}>Mostrar</span>
        <Select
          size="small"
          style={{ width: 110 }}
          value={tail}
          onChange={(v) => setTail(v)}
          options={[
            { value: 100, label: '100 líneas' },
            { value: 500, label: '500 líneas' },
            { value: 1000, label: '1,000 líneas' },
            { value: 5000, label: '5,000 líneas' },
          ]}
        />
        <Button size="small" icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
          Recargar
        </Button>
        {canFlush && (
          <Popconfirm
            title="¿Vaciar log de la cola?"
            description="Esta acción no se puede deshacer."
            onConfirm={() => flushMutation.mutate()}
          >
            <Button icon={<DeleteOutlined />} size="small" danger loading={flushMutation.isPending}>
              Vaciar log
            </Button>
          </Popconfirm>
        )}
        <Tag style={{ fontSize: 11 }}>Auto-refresh cada 15s</Tag>
      </Space>

      <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
        <div
          style={{
            minHeight: 300,
            maxHeight: 'calc(100vh - 320px)',
            overflow: 'auto',
            background: '#0f1115',
            padding: '12px 16px',
            fontFamily: "'JetBrains Mono', 'Fira Code', Menlo, Consolas, monospace",
            fontSize: 12,
            lineHeight: 1.7,
          }}
        >
          {isLoading ? (
            <div style={{ color: '#888' }}>Cargando…</div>
          ) : lines.length === 0 ? (
            <div style={{ color: '#666' }}>
              {fileExists ? 'El log está vacío.' : 'No existe runtime/logs/queue.log aún. Verifica el cron de cPanel.'}
            </div>
          ) : (
            lines.map((line, i) => (
              <div key={`${tail}-${i}`} style={{ color: queueLineTone(line), whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {line}
              </div>
            ))
          )}
        </div>
      </Card>
    </>
  );
}

export default function LogsPage() {
  const { data: appsData } = useQuery({
    queryKey: ['log-apps'],
    queryFn: () => logsApi.apps(),
  });

  const apps = (appsData?.data?.data ?? {}) as Record<string, string>;

  const items = [
    ...Object.entries(apps).map(([key, label]) => ({
      key,
      label,
      children: <LogsTab app={key} />,
    })),
    { key: 'queue', label: 'Queue (cron)', children: <QueueLogTab /> },
  ];

  return (
    <Card className="antd-card antd-card-bordered">
      <Tabs items={items} />
    </Card>
  );
}
