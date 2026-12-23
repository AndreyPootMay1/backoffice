import { Table, Button, App, Tag, Popconfirm, Card } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { shoppingCartsApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

interface CartItem {
  id: number;
  customer_auth_id: number;
  customer_name?: string;
  subsidiary_name?: string;
  product_name?: string;
  quantity: number;
  unit_price: string;
  line_total: number;
  created_at: string;
}

export default function ShoppingCartsPage() {
  // Solo oculta las acciones: el servidor exige manage_customers.
  const canManage = useHasPermission('manage_customers');
  const { message } = App.useApp();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['shopping-carts'],
    queryFn: () => shoppingCartsApi.list({ 'per-page': 100 }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => shoppingCartsApi.delete(id),
    onSuccess: () => {
      message.success('Registro eliminado');
      qc.invalidateQueries({ queryKey: ['shopping-carts'] });
    },
    onError: () => message.error('Error al eliminar'),
  });

  const list = (data?.data?.data?.items ?? []) as CartItem[];

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
    {
      title: 'Cliente',
      key: 'customer',
      ellipsis: true,
      render: (_: unknown, r: CartItem) => r.customer_name ?? `#${r.customer_auth_id}`,
    },
    { title: 'Tienda', dataIndex: 'subsidiary_name', key: 'subsidiary', ellipsis: true },
    { title: 'Producto', dataIndex: 'product_name', key: 'product', ellipsis: true },
    { title: 'Cant.', dataIndex: 'quantity', key: 'quantity', width: 70 },
    {
      title: 'P. Unitario',
      dataIndex: 'unit_price',
      key: 'unit_price',
      render: (v: string) => `$${Number(v).toFixed(2)}`,
    },
    {
      title: 'Total',
      dataIndex: 'line_total',
      key: 'line_total',
      render: (v: number) => <Tag color="green">${Number(v).toFixed(2)}</Tag>,
    },
    { title: 'Fecha', dataIndex: 'created_at', key: 'created_at', width: 160 },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: unknown, r: CartItem) => (
        <Popconfirm title="¿Eliminar este registro del carrito?" onConfirm={() => deleteMutation.mutate(r.id)}>
          <Button size="small" danger>
            Eliminar
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <Card className="antd-card antd-card-bordered" styles={{ body: { padding: 0 } }}>
      <Table
        dataSource={list}
        columns={canManage ? columns : columns.filter((c) => c.key !== 'actions')}
        rowKey="id"
        loading={isLoading}
        size="small"
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 20, showTotal: (t) => `${t} registros` }}
      />
    </Card>
  );
}
