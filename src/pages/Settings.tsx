import { useEffect } from 'react';
import { Card, Form, Input, Button, Switch, Typography, Spin, App, Divider } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '@/api/resources';

const { Title, Text } = Typography;

export default function SettingsPage() {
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
            loading={rainyDayMutation.isPending}
            onChange={(checked) => rainyDayMutation.mutate(checked)}
          />
        </div>

        <Divider />

        <Title level={5}>Parámetros de plataforma</Title>
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => updateMutation.mutate(values)}
        >
          {Object.keys(settings).map((key) => (
            <Form.Item key={key} label={key} name={key}>
              <Input />
            </Form.Item>
          ))}
          <Button
            type="primary"
            htmlType="submit"
            loading={updateMutation.isPending}
          >
            Guardar cambios
          </Button>
        </Form>
      </Card>
    </Spin>
  );
}
