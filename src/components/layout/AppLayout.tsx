import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Layout, Menu, Avatar, Dropdown, Badge, Typography, Space,
  Button, App, Drawer, Grid,
} from 'antd';
import {
  DashboardOutlined, ShoppingCartOutlined, UserOutlined, CarOutlined,
  ShopOutlined, TeamOutlined, CustomerServiceOutlined, SettingOutlined,
  WalletOutlined, AppstoreOutlined,   LogoutOutlined,
  BellOutlined, MenuOutlined, DollarOutlined, SwapOutlined,
  ShoppingOutlined, UsergroupAddOutlined, FileTextOutlined,
  TabletOutlined, TagsOutlined, WarningOutlined, ThunderboltOutlined,
  CalculatorOutlined, FireOutlined, IdcardOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '@/store/authStore';
import { authApi } from '@/api/auth';
import { useSocket } from '@/hooks/useSocket';
import { useEffect, useState } from 'react';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;
const { useBreakpoint } = Grid;

const menuItems = [
  { key: '/dashboard',      icon: <DashboardOutlined />,       label: 'Dashboard'     },
  { key: '/orders',         icon: <ShoppingCartOutlined />,    label: 'Pedidos'       },
  { key: '/customers',      icon: <UserOutlined />,            label: 'Clientes'      },
  { key: '/deliverymen',    icon: <CarOutlined />,             label: 'Repartidores'  },
  { key: '/subsidiaries',   icon: <ShopOutlined />,            label: 'Tiendas'       },
  { key: '/partners',       icon: <TeamOutlined />,            label: 'Comerciantes'  },
  { key: '/products',       icon: <AppstoreOutlined />,        label: 'Productos'     },
  { key: '/promotions',     icon: <ThunderboltOutlined />,     label: 'Promociones'   },
  { key: '/wallets',         icon: <WalletOutlined />,          label: 'Wallets'         },
  { key: '/wallet-payments', icon: <DollarOutlined />,          label: 'Pagos de Wallet' },
  { key: '/deliveryman-finance', icon: <DollarOutlined />,      label: 'Finanzas Repartidores' },
  { key: '/delivery-operations', icon: <WarningOutlined />,     label: 'Incidencias de Entrega' },
  { key: '/cash-payments',   icon: <DollarOutlined />,          label: 'Pagos en Efectivo' },
  { key: '/held-ids',        icon: <IdcardOutlined />,          label: 'Credenciales retenidas' },
  { key: '/store-balances',  icon: <SwapOutlined />,            label: 'Adeudos tienda ↔ repartidor' },
  { key: '/cancellation-charges', icon: <WarningOutlined />,    label: 'Cargos por cancelación' },
  {
    key: 'cash-group',
    icon: <CalculatorOutlined />,
    label: 'Caja',
    children: [
      { key: '/cash-terminals', label: 'Terminales' },
      { key: '/cash-shifts',    label: 'Turnos y cortes' },
    ],
  },
  { key: '/shopping-carts',  icon: <ShoppingOutlined />,        label: 'Carritos'        },
  { key: '/exchange-rates',  icon: <SwapOutlined />,            label: 'Tipos de Cambio' },
  {
    key: 'catalog-group',
    icon: <TagsOutlined />,
    label: 'Catálogos',
    children: [
      { key: '/catalogs',            label: 'Catálogos generales' },
      { key: '/product-categories',  label: 'Categorías' },
      { key: '/subcategories',       label: 'Subcategorías' },
      { key: '/currencies',          label: 'Monedas' },
      { key: '/taxes-fees',          label: 'Impuestos/Tarifas' },
      { key: '/delivery-rates',      label: 'Tarifario' },
      { key: '/cancellation-reasons', label: 'Motivos de cancelación' },
    ],
  },
  { key: '/users',           icon: <UsergroupAddOutlined />,    label: 'Usuarios'        },
  { key: '/support',         icon: <CustomerServiceOutlined />, label: 'Soporte'         },
  { key: '/demand',          icon: <FireOutlined />,            label: 'Demanda'         },
  { key: '/settings',        icon: <SettingOutlined />,         label: 'Configuración'   },
  { key: '/device-tokens',   icon: <TabletOutlined />,          label: 'Tokens de Dispositivos' },
  { key: '/partner-device-tokens', icon: <TabletOutlined />,    label: 'Tokens de Comerciantes' },
  { key: '/logs',            icon: <FileTextOutlined />,        label: 'Logs del sistema' },
];

export default function AppLayout() {
  const navigate    = useNavigate();
  const location    = useLocation();
  const { message } = App.useApp();
  const { user, logout } = useAuthStore();
  const socket      = useSocket();
  const screens     = useBreakpoint();
  const isMobile    = !screens.md;

  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);

  useEffect(() => {
    if (!socket) return;

    // CORRECCIÓN 2026-09-22: el backoffice se conecta con
    // `auth: { token, role: 'backoffice' }` (ver useSocket.ts) — sin
    // deliveryman_auth_id/customer_auth_id/subsidiary_id/partner_auth_id, así
    // que el relay solo lo une a la room `backoffice` (tras verificar el token
    // contra el adminapi) y a ninguna room por sucursal/usuario
    // (server.js::joinFromIdentity). Un evento público con rooms
    // calculadas (new-order es por sucursal, los tickets por
    // deliveryman/customer) solo llega bajo su nombre crudo A ESAS rooms —
    // el backoffice, al no estar en ninguna, nunca lo recibía así estuviera
    // escuchando el nombre correcto. El propio relay ya lo dice en su
    // comentario: los eventos públicos también se difunden bajo
    // `global:<evento>` "useful for admin/observer dashboards" — ese es el
    // canal que un dashboard sin sucursal propia debe escuchar. El fix de
    // hoy temprano (agregar estos `socket.on(...)`) quedaba incompleto sin
    // esto — los tickets de soporte nunca habrían llegado en la práctica.
    socket.on('global:new-order', () => {
      setNotifCount((n) => n + 1);
      message.info('Nuevo pedido recibido');
    });

    // Tickets de soporte — antes se quedaban solo en la tabla, nadie del
    // equipo se enteraba en vivo.
    socket.on('global:new-deliveryman-support-ticket', () => {
      setNotifCount((n) => n + 1);
      message.warning('Nuevo ticket de soporte de un repartidor');
    });
    socket.on('global:new-customer-support-ticket', () => {
      setNotifCount((n) => n + 1);
      message.warning('Nuevo ticket de soporte de un cliente');
    });
    socket.on('global:new-merchant-support-ticket', () => {
      setNotifCount((n) => n + 1);
      message.warning('Nuevo ticket de soporte de un comercio');
    });
    socket.on('global:new-support-ticket-message', () => {
      setNotifCount((n) => n + 1);
      message.info('Nuevo mensaje en un ticket de soporte');
    });

    return () => {
      socket.off('global:new-order');
      socket.off('global:new-deliveryman-support-ticket');
      socket.off('global:new-customer-support-ticket');
      socket.off('global:new-merchant-support-ticket');
      socket.off('global:new-support-ticket-message');
    };
  }, [socket, message]);

  // Close mobile drawer when route changes
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const handleLogout = async () => {
    try { await authApi.logout(); } catch { /* ignore */ }
    finally { logout(); navigate('/login'); }
  };

  const userMenu = {
    items: [
      { key: 'logout', icon: <LogoutOutlined />, label: 'Cerrar sesión', onClick: handleLogout },
    ],
  };

  const menuNav = (
    <Menu
      theme="dark"
      mode="inline"
      selectedKeys={[location.pathname]}
      defaultOpenKeys={['catalog-group']}
      items={menuItems}
      onClick={({ key }) => navigate(key)}
    />
  );

  const logoBlock = (collapsed?: boolean) => (
    <div
      style={{
        padding: '16px 12px',
        textAlign: 'center',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        marginBottom: 8,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
      }}
    >
      {!collapsed && (
        <Text strong style={{ color: '#fff', fontSize: 16 }}>
          OPU Admin
        </Text>
      )}
      {collapsed && <Text style={{ color: '#fff', fontSize: 18 }}>O</Text>}
    </div>
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* ── Desktop Sider ── */}
      {!isMobile && (
        <Sider
          collapsible
          collapsed={desktopCollapsed}
          onCollapse={setDesktopCollapsed}
          width={220}
          theme="dark"
          style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'auto', flexShrink: 0 }}
        >
          {logoBlock(desktopCollapsed)}
          {menuNav}
        </Sider>
      )}

      {/* ── Mobile nav Drawer ── */}
      {isMobile && (
        <Drawer
          placement="left"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          width={220}
          styles={{ body: { padding: 0, background: '#001529' }, header: { display: 'none' } }}
        >
          {logoBlock(false)}
          {menuNav}
        </Drawer>
      )}

      <Layout style={{ overflow: 'hidden' }}>
        {/* ── Header ── */}
        <Header
          style={{
            padding: '0 16px',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            boxShadow: '0 1px 4px rgba(0,0,0,0.1)',
            position: 'sticky',
            top: 0,
            zIndex: 100,
          }}
        >
          <Space>
            {isMobile && (
              <Button
                type="text"
                icon={<MenuOutlined style={{ fontSize: 18 }} />}
                onClick={() => setMobileOpen(true)}
              />
            )}
            {isMobile && (
              <Text strong style={{ fontSize: 15 }}>OPU Admin</Text>
            )}
          </Space>

          <Space>
            <Badge count={notifCount} offset={[0, 4]}>
              <Button
                type="text"
                icon={<BellOutlined style={{ fontSize: 18 }} />}
                onClick={() => setNotifCount(0)}
              />
            </Badge>

            <Dropdown menu={userMenu} placement="bottomRight" trigger={['click']}>
              <Space style={{ cursor: 'pointer' }}>
                <Avatar icon={<UserOutlined />} style={{ backgroundColor: '#ec4899' }} />
                {!isMobile && user && <Text>{user.username}</Text>}
              </Space>
            </Dropdown>
          </Space>
        </Header>

        {/* ── Content ── */}
        <Content
          style={{
            margin: isMobile ? '12px 8px' : '24px',
            minHeight: 'calc(100vh - 64px)',
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
