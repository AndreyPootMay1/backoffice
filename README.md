# OPU Backoffice

Panel de administración SPA para la plataforma de delivery **OPU**, optimizado para tablets y dispositivos móviles.

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Framework | React 18 + TypeScript 5 |
| Build tool | Vite 5 |
| UI | Ant Design 5, @ant-design/icons, @ant-design/plots |
| Estado servidor | TanStack React Query 5 |
| Estado global | Zustand (auth persistido en localStorage) |
| HTTP | Axios con interceptores JWT |
| Enrutamiento | React Router DOM v6 |
| Tiempo real | Socket.IO Client |
| Backend | API REST (Yii2 PHP) |

## Módulos

| Ruta | Página | Función |
|---|---|---|
| `/dashboard` | Dashboard | KPIs, órdenes recientes, productos top |
| `/orders` | Órdenes | CRUD de órdenes de compra, cambio de estado, asignar repartidor |
| `/customers` | Clientes | CRUD de clientes |
| `/deliverymen` | Repartidores | CRUD, saldo, estado de conexión, pagos de cartera |
| `/subsidiaries` | Tiendas | CRUD, comisión, logos |
| `/partners` | Comerciantes | CRUD |
| `/products` | Productos | CRUD, galería de fotos, exportación/importación Excel |
| `/wallets` | Carteras | Carteras de repartidores y tiendas, recargas y ajustes |
| `/wallet-payments` | Pagos Cartera | Registro y consulta de pagos de cartera |
| `/cash-payments` | Pagos Efectivo | Confirmar o cancelar pagos en efectivo |
| `/shopping-carts` | Carritos | Carritos de compra activos |
| `/exchange-rates` | Tasas de cambio | CRUD de tasas de cambio |
| `/users` | Usuarios | CRUD de usuarios administradores |
| `/support` | Tickets Soporte | Gestión de tickets y respuestas |
| `/settings` | Configuración | Parámetros de plataforma, modo lluvia |
| `/logs` | Logs | Visor de logs del sistema |
| `/cash-registers` | Cajas | Cierres y movimientos de caja |

## Arquitectura

```
index.html → main.tsx (providers) → App.tsx (rutas) → AppLayout.tsx (sidebar) → Página
```

- Autenticación JWT con redirección automática en 401
- Socket.IO para notificaciones en tiempo real (nuevas órdenes, cambios de estado)
- Tabla genérica reutilizable (`ResourceTable`) con acciones CRUD
- Todo el estado del servidor manejado con React Query (caché, invalidación)

## Desarrollo

```bash
npm install
npm run dev      # Inicia servidor de desarrollo con proxy a la API
npm run build    # Build de producción
npm run lint     # ESLint
```

## API

El frontend consume una API REST en `<VITE_API_URL>/adminapi/v1/`. Los endpoints incluyen autenticación, dashboard, órdenes, clientes, repartidores, tiendas, comerciantes, productos, carteras, pagos, soporte, logs y configuración.
