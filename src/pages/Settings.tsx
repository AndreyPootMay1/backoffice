import { useEffect } from 'react';
import { Card, Form, Input, Button, Switch, Typography, Spin, App, Divider } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '@/api/resources';
import { useHasPermission } from '@/hooks/usePermission';

const { Title, Text } = Typography;

export default function SettingsPage() {
  // Solo oculta las acciones: el servidor exige manage_settings.
  const canManage = useHasPermission('manage_settings');
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  const settings = (data?.data?.data ?? {}) as Record<string, { value?: unknown }>;

  useEffect(() => {
    if (settings) {
      const flat: Record<string, unknown> = {};
      Object.entries(settings).forEach(([k, v]) => {
        flat[k] = typeof v === 'object' && v !== null ? (v as { value?: unknown }).value : v;
      });
      form.setFieldsValue(flat);
    }
  }, [settings, form]);

  const updateMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) => settingsApi.update(values),
    onSuccess: () => {
      message.success('Configuración guardada');
      qc.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: () => message.error('Error al guardar'),
  });

  const rainyDayMutation = useMutation({
    mutationFn: (enabled: boolean) => settingsApi.toggleRainyDay(enabled ? 1 : 0),
    onSuccess: (res) => {
      const d = res?.data?.data as { rainy_day?: number } | undefined;
      message.success(`Modo lluvia ${d?.rainy_day ? 'activado' : 'desactivado'}`);
      qc.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: () => message.error('Error al cambiar modo lluvia'),
  });

  const opuclickRaw = settings['opuclick_orders_to_db'];
  const opuclickOn = Number(typeof opuclickRaw === 'object' && opuclickRaw !== null ? (opuclickRaw as { value?: unknown }).value : opuclickRaw) === 1;

  const opuclickMutation = useMutation({
    mutationFn: (enabled: boolean) => settingsApi.update({ opuclick_orders_to_db: enabled ? 1 : 0 }),
    onSuccess: (_res, enabled) => {
      message.success(enabled ? 'Los pedidos de OpuClick se guardan en la base de datos' : 'Los pedidos de OpuClick se envían por WhatsApp');
      qc.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: () => message.error('Error al cambiar el destino de los pedidos de OpuClick'),
  });

  return (
    <Spin spinning={isLoading}>
      <Title level={3}>Configuración general</Title>

      <Card style={{ maxWidth: 600 }}>
        <Title level={5}>Modo lluvia</Title>
        <Text type="secondary">
          Activa un recargo adicional en todos los pedidos.
        </Text>
        <div style={{ marginTop: 12 }}>
          <Switch
            disabled={!canManage}
            loading={rainyDayMutation.isPending}
            onChange={(checked) => rainyDayMutation.mutate(checked)}
          />
        </div>

        <Divider />

        <Title level={5}>Pedidos de OpuClick</Title>
        <Text type="secondary">
          Activado, los pedidos web se guardan en la base de datos y la tienda debe confirmarlos. Desactivado, siguen
          enviándose por WhatsApp a la tienda.
        </Text>
        <div style={{ marginTop: 12 }}>
          <Switch
            checked={opuclickOn}
            disabled={!canManage}
            loading={opuclickMutation.isPending}
            onChange={(checked) => opuclickMutation.mutate(checked)}
          />
        </div>

        <Divider />

        <Title level={5}>Parámetros de plataforma</Title>
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => updateMutation.mutate(values)}
        >
          {Object.keys(settings).filter((key) => key !== 'opuclick_orders_to_db').map((key) => (
            <Form.Item key={key} label={key} name={key}>
              <Input />
            </Form.Item>
          ))}
          {canManage && (
            <Button
              type="primary"
              htmlType="submit"
              loading={updateMutation.isPending}
            >
              Guardar cambios
            </Button>
          )}
        </Form>
      </Card>
    </Spin>
  );
}
