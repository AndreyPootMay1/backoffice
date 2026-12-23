import { useState } from 'react';
import {
  Drawer, Form, Input, InputNumber, Select, App, Button, Image, Typography,
  Upload, Avatar, Divider, Space, Popconfirm, Modal, UploadProps, Tag,
} from 'antd';
import { UploadOutlined, PictureOutlined, DeleteOutlined, PlusOutlined, SearchOutlined, DownloadOutlined, ImportOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productsApi, productCategoriesApi, subsidiariesApi, taxesFeesApi } from '@/api/resources';
import { ResourceTable, useDrawerWidth } from '@/components/common/ResourceTable';
import { StatusTag } from '@/components/common/StatusTag';
import { ACTIVE_STATUS } from '@/constants/enums';
import { useHasPermission } from '@/hooks/usePermission';

const { Text } = Typography;

interface Product {
  id: number;
  folio?: string;
  product_name?: string;
  product_description?: string;
  price?: string | number;
  subsidiary_id?: number;
  subsidiary_name?: string | null;
  file_path?: string | null;
  image_url?: string | null;
  is_available?: number;
  active?: number;
  created_at?: string;
}

interface ProductPhoto {
  id: number;
  file_name?: string;
  description?: string;
  photo_url?: string | null;
}

interface Category { id: number; name?: string }
interface Subsidiary { id: number; name?: string }

const IMG_FALLBACK =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function ProductGallery({ productId }: { productId: number }) {
  const { message } = App.useApp();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['product-photos', productId],
    queryFn: () => productsApi.photos(productId),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['product-photos', productId] });
  const onError = (err: { response?: { data?: { message?: string } } }) =>
    message.error(err?.response?.data?.message ?? 'Error en la operación');

  const addMutation = useMutation({
    mutationFn: (file: File) => productsApi.addPhoto(productId, file),
    onSuccess: () => { message.success('Foto agregada'); invalidate(); },
    onError,
  });

  const deleteMutation = useMutation({
    mutationFn: (photoId: number) => productsApi.deletePhoto(photoId),
    onSuccess: () => { message.success('Foto eliminada'); invalidate(); },
    onError,
  });

  const photos = (data?.data?.data ?? []) as ProductPhoto[];

  return (
    <div>
      <Space style={{ marginBottom: 8 }} align="center">
        <Text strong>Galería de fotos</Text>
        <Upload
          showUploadList={false}
          accept="image/*"
          beforeUpload={(file) => {
            addMutation.mutate(file);
            return false;
          }}
        >
          <Button size="small" icon={<PlusOutlined />} loading={addMutation.isPending}>
            Agregar foto
          </Button>
        </Upload>
      </Space>

      {isLoading && <Text type="secondary">Cargando fotos…</Text>}
      {!isLoading && photos.length === 0 && (
        <div><Text type="secondary">Sin fotos en la galería.</Text></div>
      )}

      <Space wrap>
        {photos.map((p) => (
          <div key={p.id} style={{ position: 'relative', textAlign: 'center' }}>
            <Image
              src={p.photo_url ?? ''}
              width={88}
              height={88}
              style={{ objectFit: 'cover', borderRadius: 8 }}
              fallback={IMG_FALLBACK}
            />
            <div>
              <Popconfirm title="¿Eliminar esta foto?" onConfirm={() => deleteMutation.mutate(p.id)}>
                <Button size="small" type="text" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </div>
          </div>
        ))}
      </Space>
    </div>
  );
}

interface ProductTaxLink {
  id: number;
  tax_fee_id: number;
  tax_fee?: { short_name?: string; value?: string; type?: number } | null;
}

function ProductTaxes({ productId }: { productId: number }) {
  const { message } = App.useApp();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['product-taxes', productId],
    queryFn: () => productsApi.taxes(productId),
  });

  const { data: taxData } = useQuery({
    queryKey: ['taxes-fees-options'],
    queryFn: () => taxesFeesApi.list(),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['product-taxes', productId] });
  const onError = (err: { response?: { data?: { message?: string } } }) =>
    message.error(err?.response?.data?.message ?? 'Error en la operación');

  const addMutation = useMutation({
    mutationFn: (taxFeeId: number) => productsApi.addTax(productId, taxFeeId),
    onSuccess: () => { message.success('Impuesto/tarifa asignado'); invalidate(); },
    onError,
  });

  const removeMutation = useMutation({
    mutationFn: (linkId: number) => productsApi.removeTax(linkId),
    onSuccess: () => { message.success('Impuesto/tarifa removido'); invalidate(); },
    onError,
  });

  const links = (data?.data?.data ?? []) as ProductTaxLink[];
  const allTaxes = (taxData?.data?.data?.items ?? []) as Array<{ id: number; short_name: string }>;
  const assignedIds = new Set(links.map((l) => l.tax_fee_id));
  const availableOptions = allTaxes
    .filter((t) => !assignedIds.has(t.id))
    .map((t) => ({ value: t.id, label: t.short_name }));

  return (
    <div>
      <Text strong>Impuestos/tarifas</Text>
      {isLoading && <div><Text type="secondary">Cargando…</Text></div>}
      {!isLoading && links.length === 0 && (
        <div><Text type="secondary">Sin impuestos/tarifas asignados.</Text></div>
      )}
      <Space wrap style={{ margin: '8px 0' }}>
        {links.map((l) => (
          <Tag key={l.id} closable onClose={(e) => { e.preventDefault(); removeMutation.mutate(l.id); }}>
            {l.tax_fee?.short_name ?? `#${l.tax_fee_id}`}
          </Tag>
        ))}
      </Space>
      <Select
        placeholder="Asignar impuesto/tarifa…"
        style={{ width: '100%' }}
        showSearch
        optionFilterProp="label"
        options={availableOptions}
        onChange={(taxFeeId: number) => addMutation.mutate(taxFeeId)}
      />
    </div>
  );
}

export default function ProductsPage() {
  // Solo oculta las acciones: el servidor exige manage_products.
  const canManage = useHasPermission('manage_products');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const drawerWidth = useDrawerWidth(520);

  const [page, setPage]           = useState(1);
  const [pageSize, setPageSize]   = useState(20);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing]     = useState<Product | null>(null);
  const [storeFilter, setStoreFilter] = useState<number>();
  const [searchFilter, setSearchFilter] = useState('');
  const [form] = Form.useForm();

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const handleExport = async () => {
    try {
      const res = await productsApi.export(storeFilter ? { subsidiary_id: storeFilter } : {});
      triggerDownload(res.data as Blob, `productos_${new Date().toISOString().slice(0, 10)}.xlsx`);
      message.success('Exportación completada');
    } catch {
      message.error('Error al exportar');
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await productsApi.downloadTemplate();
      triggerDownload(res.data as Blob, 'plantilla_importacion_productos.xlsx');
    } catch {
      message.error('Error al descargar la plantilla');
    }
  };

  const importMutation = useMutation({
    mutationFn: (file: File) => productsApi.importProducts(file),
    onSuccess: (res) => {
      const d = res.data.data;
      const msg = `Importación completada: ${d.created} creados, ${d.updated} actualizados.`;
      if (d.errors && d.errors.length > 0) {
        message.warning(`${msg} ${d.errors.length} errores.`);
        Modal.warning({
          title: 'Errores de importación',
          content: (
            <ul style={{ maxHeight: 300, overflow: 'auto', paddingLeft: 20 }}>
              {d.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          ),
        });
      } else {
        message.success(msg);
      }
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err: { response?: { data?: { message?: string } } }) =>
      message.error(err?.response?.data?.message ?? 'Error al importar'),
  });

  const handleFileChange: UploadProps['beforeUpload'] = (file) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['xlsx', 'xls', 'ods', 'csv'].includes(ext)) {
      message.error('Formato no soportado. Use .xlsx, .xls, .ods o .csv.');
      return Upload.LIST_IGNORE;
    }
    importMutation.mutate(file as File);
    return Upload.LIST_IGNORE;
  };

  const { data, isLoading } = useQuery({
    queryKey: ['products', page, pageSize, storeFilter, searchFilter],
    queryFn: () => productsApi.list({
      page,
      'per-page': pageSize,
      ...(storeFilter ? { subsidiary_id: storeFilter } : {}),
      ...(searchFilter ? { search: searchFilter } : {}),
    }),
  });

  const { data: catsData } = useQuery({
    queryKey: ['product-categories'],
    queryFn: () => productCategoriesApi.list(),
  });

  const { data: storesData } = useQuery({
    queryKey: ['subsidiaries-list'],
    queryFn: () => subsidiariesApi.list({ 'per-page': 200 }),
  });

  const onError = (err: { response?: { data?: { message?: string } } }) =>
    message.error(err?.response?.data?.message ?? 'Error al guardar');

  const saveMutation = useMutation({
    mutationFn: (values: Partial<Product>) =>
      editing ? productsApi.update(editing.id, values) : productsApi.create(values),
    onSuccess: () => {
      message.success(editing ? 'Actualizado' : 'Creado');
      qc.invalidateQueries({ queryKey: ['products'] });
      setDrawerOpen(false);
    },
    onError,
  });

  const uploadMutation = useMutation({
    mutationFn: ({ id, file }: { id: number; file: File }) => productsApi.uploadImage(id, file),
    onSuccess: (res) => {
      message.success('Imagen actualizada');
      qc.invalidateQueries({ queryKey: ['products'] });
      setEditing((prev) => (prev ? { ...prev, image_url: res.data.data.image_url } : prev));
    },
    onError,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => productsApi.delete(id),
    onSuccess: () => { message.success('Eliminado'); qc.invalidateQueries({ queryKey: ['products'] }); },
    onError,
  });

  const products    = (data?.data?.data?.items ?? []) as Product[];
  const pagination  = data?.data?.data?.pagination;
  const _categories = (catsData?.data?.data?.items ?? []) as Category[]; void _categories;
  const stores      = (storesData?.data?.data?.items ?? []) as Subsidiary[];

  const openCreate = () => { setEditing(null); form.resetFields(); setDrawerOpen(true); };
  const openEdit   = (r: Product) => {
    setEditing(r);
    form.setFieldsValue({
      product_name: r.product_name,
      product_description: r.product_description,
      price: r.price,
      subsidiary_id: r.subsidiary_id,
      is_available: r.is_available,
    });
    setDrawerOpen(true);
  };

  const columns = [
    {
      title: '',
      dataIndex: 'image_url',
      key: 'image',
      width: 60,
      render: (v: string | null) =>
        v ? (
          <Avatar shape="square" size={40} src={v} />
        ) : (
          <Avatar shape="square" size={40} icon={<PictureOutlined />} />
        ),
    },
    {
      title: 'Folio',
      dataIndex: 'folio',
      key: 'folio',
      width: 90,
    },
    {
      title: 'Nombre',
      dataIndex: 'product_name',
      key: 'product_name',
      ellipsis: true,
    },
    {
      title: 'Tienda',
      dataIndex: 'subsidiary_name',
      key: 'subsidiary_name',
      ellipsis: true,
      responsive: ['md'] as ('md')[],
      render: (v: string | null, r: Product) => v ?? `#${r.subsidiary_id}`,
    },
    {
      title: 'Precio',
      dataIndex: 'price',
      key: 'price',
      render: (v: string | number) => `$${Number(v).toFixed(2)}`,
      width: 90,
    },
    {
      title: 'Estado',
      dataIndex: 'active',
      key: 'active',
      render: (v: number) => <StatusTag map={ACTIVE_STATUS} value={v} />,
    },
  ];

  return (
    <>
      <ResourceTable
        title="Productos"
        dataSource={products}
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
        onEdit={canManage ? openEdit : undefined}
        onDelete={canManage ? (id) => deleteMutation.mutate(id) : undefined}
        onCreate={canManage ? openCreate : undefined}
        extra={
          <Space wrap>
            <Select
              allowClear
              placeholder="Filtrar por tienda"
              style={{ width: 160 }}
              value={storeFilter}
              onChange={(v) => { setStoreFilter(v); setPage(1); }}
              options={stores.map((s) => ({ value: s.id, label: s.name ?? `#${s.id}` }))}
              size="small"
            />
            <Input
              placeholder="Buscar por nombre"
              prefix={<SearchOutlined />}
              style={{ width: 170 }}
              value={searchFilter}
              onChange={(e) => { setSearchFilter(e.target.value); setPage(1); }}
              allowClear
              size="small"
            />
            <Button icon={<DownloadOutlined />} size="small" onClick={handleExport}>
              Exportar
            </Button>
            <Button icon={<DownloadOutlined />} size="small" onClick={handleDownloadTemplate}>
              Plantilla
            </Button>
            {canManage && (
              <Upload showUploadList={false} accept=".xlsx,.xls,.ods,.csv" beforeUpload={handleFileChange}>
                <Button icon={<ImportOutlined />} size="small" loading={importMutation.isPending}>
                  Importar
                </Button>
              </Upload>
            )}
          </Space>
        }
      />

      <Drawer
        title={editing ? `Editar: ${editing.product_name ?? ''}` : 'Nuevo producto'}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={drawerWidth}
      >
        {/* Main image preview + replace (only when editing) */}
        {editing && (
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            {editing.image_url ? (
              <Image
                src={editing.image_url}
                alt={editing.product_name}
                width={160}
                height={120}
                style={{ objectFit: 'cover', borderRadius: 8 }}
                fallback={IMG_FALLBACK}
              />
            ) : (
              <Avatar shape="square" size={120} icon={<PictureOutlined />} />
            )}
            <div style={{ marginTop: 8 }}>
              <Upload
                showUploadList={false}
                accept="image/*"
                beforeUpload={(file) => {
                  uploadMutation.mutate({ id: editing.id, file });
                  return false;
                }}
              >
                <Button icon={<UploadOutlined />} loading={uploadMutation.isPending} size="small">
                  Cambiar imagen principal
                </Button>
              </Upload>
            </div>
          </div>
        )}

        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Form.Item label="Nombre" name="product_name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item label="Descripción" name="product_description">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item label="Precio" name="price" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Tienda" name="subsidiary_id" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={stores.map((s) => ({ value: s.id, label: s.name ?? `#${s.id}` }))}
              placeholder="Selecciona tienda"
            />
          </Form.Item>
          <Form.Item label="Disponible" name="is_available">
            <Select
              options={[{ value: 1, label: 'Sí' }, { value: 0, label: 'No' }]}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saveMutation.isPending} block>
            Guardar
          </Button>
        </Form>

        {/* Gallery (only when editing) */}
        {editing && (
          <>
            <Divider style={{ margin: '16px 0' }} />
            <ProductGallery productId={editing.id} />
            <Divider style={{ margin: '16px 0' }} />
            <ProductTaxes productId={editing.id} />
          </>
        )}
      </Drawer>
    </>
  );
}
