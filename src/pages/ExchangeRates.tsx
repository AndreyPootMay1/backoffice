import { useState } from 'react';
import { Table, Button, Modal, Form, InputNumber, DatePicker, Select, App, Tag, Space, Popconfirm, Card } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { exchangeRatesApi, currenciesApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface ExchangeRate {
  id: number;
  base_currency_id: number;
  dest_currency_id: number;
  base_currency_name?: string;
  dest_currency_name?: string;
  exchange_rate: string;
  exchange_rate_date: string;
  latest: number;
  active: number;
}

export default function ExchangeRatesPage() {
  // Solo oculta las acciones: el servidor exige manage_catalogs.
  const canManage = useHasPermission('manage_catalogs');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['exchange-rates'],
    queryFn: () => exchangeRatesApi.list({ 'per-page': 100 }),
  });

  const { data: currData } = useQuery({
    queryKey: ['currencies-options'],
    queryFn: () => currenciesApi.list(),
    enabled: createOpen,
  });

  const createMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      exchangeRatesApi.create({
        ...values,
        exchange_rate_date: values.exchange_rate_date
          ? dayjs(values.exchange_rate_date as string).format('YYYY-MM-DD')
          : undefined,
      }),
    onSuccess: () => {
      message.success('Tasa de cambio creada');
      qc.invalidateQueries({ queryKey: ['exchange-rates'] });
      setCreateOpen(false);
      form.resetFields();
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al crear la tasa'),
  });

  const toggleMutation = useMutation({
    mutationFn: (r: ExchangeRate) =>
      r.active ? exchangeRatesApi.inactivate(r.id) : exchangeRatesApi.reactivate(r.id),
    onSuccess: () => {
      message.success('Estado actualizado');
      qc.invalidateQueries({ queryKey: ['exchange-rates'] });
    },
    onError: () => message.error('Error al cambiar el estado'),
  });

  const list = (data?.data?.data?.items ?? []) as ExchangeRate[];
  const currencyItems = (currData?.data?.data?.items ?? []) as Array<{ id: number; name: string }>;
  const currencyOptions = currencyItems.map((c) => ({ value: c.id, label: c.name }));

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Base',
      key: 'base',
      render: (_: unknown, r: ExchangeRate) => r.base_currency_name ?? `#${r.base_currency_id}`,
    },
    {
      title: 'Destino',
      key: 'dest',
      render: (_: unknown, r: ExchangeRate) => r.dest_currency_name ?? `#${r.dest_currency_id}`,
    },
    {
      title: 'Tasa',
      dataIndex: 'exchange_rate',
      key: 'rate',
      render: (v: string) => Number(v).toFixed(4),
    },
    { title: 'Fecha', dataIndex: 'exchange_rate_date', key: 'date', width: 120 },
    {
      title: 'Vigente',
      dataIndex: 'latest',
      key: 'latest',
      width: 90,
      render: (v: number) => (v ? <Tag color="blue">Sí</Tag> : <Tag>No</Tag>),
    },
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
      render: (_: unknown, r: ExchangeRate) => (
        <Popconfirm
          title={r.active ? '¿Inactivar esta tasa?' : '¿Reactivar esta tasa?'}
          onConfirm={() => toggleMutation.mutate(r)}
        >
          <Button size="small">{r.active ? 'Inactivar' : 'Reactivar'}</Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Nueva tasa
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
          pagination={{ pageSize: 20, showTotal: (t) => `${t} tasas` }}
        />
      </Card>

      <Modal title="Nueva tasa de cambio" open={createOpen} onCancel={() => setCreateOpen(false)} footer={null}>
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item label="Moneda base" name="base_currency_id" rules={[{ required: true }]}>
            <Select options={currencyOptions} showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item label="Moneda destino" name="dest_currency_id" rules={[{ required: true }]}>
            <Select options={currencyOptions} showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item label="Tasa" name="exchange_rate" rules={[{ required: true }]}>
            <InputNumber min={0.0001} step={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Fecha" name="exchange_rate_date" initialValue={dayjs()}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={createMutation.isPending} block>
            Crear
          </Button>
        </Form>
      </Modal>
    </>
  );
}
