import { useState } from 'react';
import { Tabs, Table, Button, Modal, Form, InputNumber, Input, App, Tag, Space, Tooltip, Card } from 'antd';
import { DollarOutlined, SearchOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { walletsApi, DeliverymanWallet, SubsidiaryWallet } from '@/api/wallets';
import { useHasPermission } from '@/hooks/usePermission';

function WalletActionButtons({
  record,
  type,
}: {
  record: { id: number; deliveryman_auth_id?: number; subsidiary_id?: number };
  type: 'deliveryman' | 'subsidiary';
}) {
  // Solo oculta las acciones: el servidor exige manage_wallets.
  const canManage = useHasPermission('manage_wallets');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [adjustOpen, setAdjustOpen]     = useState(false);
  const [form] = Form.useForm();

  const entityId = type === 'deliveryman'
    ? (record.deliveryman_auth_id ?? record.id)
    : (record.subsidiary_id ?? record.id);
  const qKey = type === 'deliveryman' ? 'dm-wallets' : 'sub-wallets';

  const rechargeMutation = useMutation({
    mutationFn: (values: { amount: number; note?: string }) =>
      type === 'deliveryman'
        ? walletsApi.rechargeDeliveryman(entityId, values.amount, values.note)
        : walletsApi.rechargeSubsidiary(entityId, values.amount),
    onSuccess: () => {
      message.success('Recarga realizada');
      qc.invalidateQueries({ queryKey: [qKey] });
      setRechargeOpen(false);
      form.resetFields();
    },
    onError: () => message.error('Error al recargar'),
  });

  const adjustMutation = useMutation({
    mutationFn: (values: { amount: number; note?: string }) =>
      type === 'deliveryman'
        ? walletsApi.adjustDeliveryman(entityId, values.amount, values.note)
        : walletsApi.adjustSubsidiary(entityId, values.amount),
    onSuccess: () => {
      message.success('Ajuste realizado');
      qc.invalidateQueries({ queryKey: [qKey] });
      setAdjustOpen(false);
      form.resetFields();
    },
    onError: () => message.error('Error al ajustar'),
  });

  return (
    <>
      {canManage && (
        <>
          <Button size="small" onClick={() => setRechargeOpen(true)} style={{ marginRight: 4 }}>
            Recargar
          </Button>
          <Button size="small" onClick={() => setAdjustOpen(true)}>
            Ajustar
          </Button>
        </>
      )}

      <Modal title="Recarga de wallet" open={rechargeOpen} onCancel={() => setRechargeOpen(false)} footer={null}>
        <Form form={form} layout="vertical" onFinish={(v) => rechargeMutation.mutate(v)}>
          <Form.Item label="Monto" name="amount" rules={[{ required: true }]}>
            <InputNumber min={0.01} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          {type === 'deliveryman' && (
            <Form.Item label="Nota" name="note">
              <Input />
            </Form.Item>
          )}
          <Button type="primary" htmlType="submit" loading={rechargeMutation.isPending} block>
            Recargar
          </Button>
        </Form>
      </Modal>

      <Modal title="Ajuste de wallet" open={adjustOpen} onCancel={() => setAdjustOpen(false)} footer={null}>
        <Form form={form} layout="vertical" onFinish={(v) => adjustMutation.mutate(v)}>
          <Form.Item label="Monto (neg. para descontar)" name="amount" rules={[{ required: true }]}>
            <InputNumber step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          {type === 'deliveryman' && (
            <Form.Item label="Nota" name="note">
              <Input />
            </Form.Item>
          )}
          <Button type="primary" htmlType="submit" loading={adjustMutation.isPending} block>
            Ajustar
          </Button>
        </Form>
      </Modal>
    </>
  );
}

function BalanceTag({ value }: { value: number }) {
  return (
    <Tag color={value < 0 ? 'red' : value === 0 ? 'default' : 'green'}>
      ${Number(value).toFixed(2)}
    </Tag>
  );
}

export default function WalletsPage() {
  const navigate = useNavigate();
  const [dmSearch, setDmSearch] = useState('');

  const { data: dmData, isLoading: dmLoading } = useQuery({
    queryKey: ['dm-wallets', dmSearch],
    queryFn: () => walletsApi.deliverymen({
      'per-page': 100,
      ...(dmSearch ? { search: dmSearch } : {}),
    }),
  });

  const { data: stData, isLoading: stLoading } = useQuery({
    queryKey: ['sub-wallets'],
    queryFn: () => walletsApi.subsidiaries({ 'per-page': 100 }),
  });

  const dmList = (dmData?.data?.data?.items ?? []) as DeliverymanWallet[];
  const stList = (stData?.data?.data?.items ?? []) as SubsidiaryWallet[];

  const dmCols = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Repartidor',
      key: 'name',
      render: (_: unknown, r: DeliverymanWallet) => r.full_name ?? r.phone_number ?? r.email ?? `#${r.deliveryman_auth_id}`,
      ellipsis: true,
    },
    {
      title: 'Balance',
      dataIndex: 'balance',
      key: 'balance',
      render: (v: number) => <BalanceTag value={v} />,
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: DeliverymanWallet) => (
        <Space>
          <WalletActionButtons record={r} type="deliveryman" />
          <Tooltip title="Ver pagos">
            <Button size="small" icon={<DollarOutlined />} onClick={() => navigate(`/wallet-payments?deliveryman_auth_id=${r.deliveryman_auth_id}`)} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const stCols = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Tienda',
      dataIndex: 'subsidiary_name',
      key: 'name',
      ellipsis: true,
      render: (v: string, r: SubsidiaryWallet) => v ?? `#${r.subsidiary_id}`,
    },
    {
      title: 'Balance',
      dataIndex: 'balance',
      key: 'balance',
      render: (v: number) => <BalanceTag value={v} />,
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: SubsidiaryWallet) => (
        <WalletActionButtons record={r} type="subsidiary" />
      ),
    },
  ];

  const dmTableHeader = (
    <Space style={{ marginBottom: 12 }}>
      <Input
        placeholder="Buscar por nombre"
        prefix={<SearchOutlined />}
        value={dmSearch}
        onChange={(e) => setDmSearch(e.target.value)}
        allowClear
        style={{ width: 250 }}
        size="small"
      />
    </Space>
  );

  const items = [
    {
      key: 'deliverymen',
      label: 'Repartidores',
      children: (
        <>
          {dmTableHeader}
          <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
            <Table
              dataSource={dmList}
              columns={dmCols}
              rowKey="id"
              loading={dmLoading}
              size="small"
              scroll={{ x: 'max-content' }}
              pagination={{ pageSize: 20, showTotal: (t) => `${t} wallets` }}
            />
          </Card>
        </>
      ),
    },
    {
      key: 'subsidiaries',
      label: 'Tiendas',
      children: (
        <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
          <Table
            dataSource={stList}
            columns={stCols}
            rowKey="id"
            loading={stLoading}
            size="small"
            scroll={{ x: 'max-content' }}
            pagination={{ pageSize: 20, showTotal: (t) => `${t} wallets` }}
          />
        </Card>
      ),
    },
  ];

  return (
    <Card className="antd-card antd-card-bordered">
      <Tabs items={items} />
    </Card>
  );
}
