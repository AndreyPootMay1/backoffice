import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import AppLayout from '@/components/layout/AppLayout';
import LoginPage from '@/pages/Login';
import DashboardPage from '@/pages/Dashboard';
import OrdersPage from '@/pages/Orders';
import OrderTrackingPage from '@/pages/OrderTracking';
import CustomersPage from '@/pages/Customers';
import DeliverymenPage from '@/pages/Deliverymen';
import SubsidiariesPage from '@/pages/Subsidiaries';
import PartnersPage from '@/pages/Partners';
import SupportTicketsPage from '@/pages/SupportTickets';
import SettingsPage from '@/pages/Settings';
import DemandPage from '@/pages/Demand';
import WalletsPage from '@/pages/Wallets';
import ProductsPage from '@/pages/Products';
import CashTerminalsPage from '@/pages/CashTerminals';
import CashShiftsPage from '@/pages/CashShifts';
import WalletPaymentsPage from '@/pages/WalletPayments';
import ExchangeRatesPage from '@/pages/ExchangeRates';
import ShoppingCartsPage from '@/pages/ShoppingCarts';
import UsersPage from '@/pages/Users';
import CashPaymentsPage from '@/pages/CashPayments';
import HeldIdsPage from '@/pages/HeldIds';
import StoreBalancesPage from '@/pages/StoreBalances';
import CancellationChargesPage from '@/pages/CancellationCharges';
import LogsPage from '@/pages/Logs';
import DeliverymanDeviceTokensPage from '@/pages/DeliverymanDeviceTokens';
import PartnerDeviceTokensPage from '@/pages/PartnerDeviceTokens';
import CatalogsPage from '@/pages/Catalogs';
import ProductCategoriesPage from '@/pages/ProductCategories';
import SubcategoriesPage from '@/pages/Subcategories';
import CurrenciesPage from '@/pages/Currencies';
import TaxesFeesPage from '@/pages/TaxesFees';
import DeliveryRatesPage from '@/pages/DeliveryRates';
import PromotionsPage from '@/pages/Promotions';
import DeliverymanFinancePage from '@/pages/DeliverymanFinance';
import DeliveryOperationsPage from '@/pages/DeliveryOperations';
import OrderCancellationReasonsPage from '@/pages/OrderCancellationReasons';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:id/tracking" element={<OrderTrackingPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="deliverymen" element={<DeliverymenPage />} />
        <Route path="subsidiaries" element={<SubsidiariesPage />} />
        <Route path="partners" element={<PartnersPage />} />
        <Route path="support" element={<SupportTicketsPage />} />
        <Route path="wallets" element={<WalletsPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="cash-terminals" element={<CashTerminalsPage />} />
        <Route path="cash-shifts" element={<CashShiftsPage />} />
        <Route path="wallet-payments" element={<WalletPaymentsPage />} />
        <Route path="exchange-rates" element={<ExchangeRatesPage />} />
        <Route path="shopping-carts" element={<ShoppingCartsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="cash-payments" element={<CashPaymentsPage />} />
        <Route path="held-ids" element={<HeldIdsPage />} />
        <Route path="store-balances" element={<StoreBalancesPage />} />
        <Route path="cancellation-charges" element={<CancellationChargesPage />} />
        <Route path="demand" element={<DemandPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="logs" element={<LogsPage />} />
        <Route path="device-tokens" element={<DeliverymanDeviceTokensPage />} />
        <Route path="partner-device-tokens" element={<PartnerDeviceTokensPage />} />
        <Route path="catalogs" element={<CatalogsPage />} />
        <Route path="product-categories" element={<ProductCategoriesPage />} />
        <Route path="subcategories" element={<SubcategoriesPage />} />
        <Route path="currencies" element={<CurrenciesPage />} />
        <Route path="taxes-fees" element={<TaxesFeesPage />} />
        <Route path="delivery-rates" element={<DeliveryRatesPage />} />
        <Route path="promotions" element={<PromotionsPage />} />
        <Route path="deliveryman-finance" element={<DeliverymanFinancePage />} />
        <Route path="delivery-operations" element={<DeliveryOperationsPage />} />
        <Route path="cancellation-reasons" element={<OrderCancellationReasonsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
