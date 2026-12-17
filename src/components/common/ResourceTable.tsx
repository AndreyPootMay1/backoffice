import { useState } from 'react';
import {
  Table, Button, Space, Popconfirm, Card, Row, Col, Typography, Grid, App,
} from 'antd';
import {
  EyeOutlined, EditOutlined, DeleteOutlined, PlusOutlined,
  CheckCircleOutlined, StopOutlined, CopyOutlined, DownloadOutlined,
} from '@ant-design/icons';
import type { TableProps } from 'antd';
import type { TablePaginationConfig } from 'antd/es/table';
import { apiClient } from '@/api/client';

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface ResourceTableProps<T extends { id: number; active?: number }> {
  title: string;
  dataSource: T[];
  columns: TableProps<T>['columns'];
  loading: boolean;
  pagination?: {
    current: number;
    pageSize: number;
    total: number;
    onChange: (page: number, size: number) => void;
  };
  onView?: (record: T) => void;
  onEdit?: (record: T) => void;
  onDuplicate?: (record: T) => void;
  onDelete?: (id: number) => void;
  onInactivate?: (id: number) => void;
  onReactivate?: (id: number) => void;
  onCreate?: () => void;
  createLabel?: string;
  createIcon?: React.ReactNode;
  extra?: React.ReactNode;
  /** Endpoint `GET .../export` (xlsx con el listado completo). Muestra el botón Exportar. */
  exportPath?: string;
  /** Filtros activos a enviar al export (sin page/per-page). */
  exportParams?: Record<string, unknown>;
}

export function ResourceTable<T extends { id: number; active?: number }>({
  title,
  dataSource,
  columns,
  loading,
  pagination,
  onView,
  onEdit,
  onDuplicate,
  onDelete,
  onInactivate,
  onReactivate,
  onCreate,
  createLabel = 'Nuevo',
  createIcon = <PlusOutlined />,
  extra,
  exportPath,
  exportParams,
}: ResourceTableProps<T>) {
  const { message } = App.useApp();
  const [exporting, setExporting] = useState(false);
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const handleExport = async () => {
    if (!exportPath) return;
    setExporting(true);
    try {
      const res = await apiClient.get(exportPath, { params: exportParams, responseType: 'blob' });
      const url = window.URL.createObjectURL(res.data as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exportPath.split('/').filter(Boolean).slice(-2, -1)[0] ?? 'listado'}_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {
      message.error('Error al exportar');
    } finally {
      setExporting(false);
    }
  };

  const actionCol: TableProps<T>['columns'] = [
    {
      title: '',
      key: 'actions',
      fixed: 'right' as const,
      width: isMobile ? 80 : 120 + (onInactivate ? 40 : 0) + (onDuplicate ? 40 : 0),
      render: (_: unknown, record: T) => (
        <Space size={4} wrap={false}>
          {onView && (
            <Button size="small" icon={<EyeOutlined />} onClick={() => onView(record)} />
          )}
          {onEdit && !isMobile && (
            <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(record)} />
          )}
          {onDuplicate && !isMobile && (
            <Button size="small" icon={<CopyOutlined />} title="Duplicar" onClick={() => onDuplicate(record)} />
          )}
          {onInactivate && record.active === 1 && (
            <Popconfirm title="¿Inactivar?" onConfirm={() => onInactivate(record.id)} okText="Sí" cancelText="No">
              <Button size="small" icon={<StopOutlined />} />
            </Popconfirm>
          )}
          {onReactivate && record.active === 0 && (
            <Popconfirm title="¿Reactivar?" onConfirm={() => onReactivate(record.id)} okText="Sí" cancelText="No">
              <Button size="small" icon={<CheckCircleOutlined />} type="primary" ghost />
            </Popconfirm>
          )}
          {onDelete && (
            <Popconfirm title="¿Eliminar?" onConfirm={() => onDelete(record.id)} okText="Sí" cancelText="No">
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const tableChange = (p: TablePaginationConfig) => {
    pagination?.onChange(p.current ?? 1, p.pageSize ?? 20);
  };

  return (
    <>
      <Row justify="space-between" align="middle" style={{ marginBottom: 12 }}>
        <Col>
          <Title level={isMobile ? 4 : 3} style={{ margin: 0 }}>{title}</Title>
        </Col>
        <Col>
          <Space>
            {extra}
            {exportPath && (
              <Button icon={<DownloadOutlined />} loading={exporting} onClick={handleExport} size={isMobile ? 'small' : 'middle'}>
                {isMobile ? '' : 'Exportar Excel'}
              </Button>
            )}
            {onCreate && (
              <Button type="primary" icon={createIcon} onClick={onCreate} size={isMobile ? 'small' : 'middle'}>
                {isMobile ? '' : createLabel}
              </Button>
            )}
          </Space>
        </Col>
      </Row>

      <Card styles={{ body: { padding: isMobile ? '8px 0' : 24 } }}>
        <Table
          dataSource={dataSource}
          columns={[...(columns ?? []), ...actionCol]}
          rowKey="id"
          loading={loading}
          scroll={{ x: 'max-content' }}
          size="small"
          pagination={
            pagination
              ? {
                  current: pagination.current,
                  pageSize: pagination.pageSize,
                  total: pagination.total,
                  showSizeChanger: !isMobile,
                  showTotal: isMobile ? undefined : (t) => `${t} registros`,
                  size: isMobile ? 'small' : 'default',
                }
              : false
          }
          onChange={tableChange}
        />
      </Card>
    </>
  );
}

/** Devuelve el ancho adecuado para Drawers según pantalla */
export function useDrawerWidth(desktop = 480) {
  const screens = useBreakpoint();
  return screens.sm ? desktop : '100%';
}
