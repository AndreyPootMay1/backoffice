import { apiClient, ApiResponse } from './client';

export const dashboardApi = {
  kpis: () =>
    apiClient.get<ApiResponse<{ current: unknown; previous: unknown }>>('/v1/dashboard/kpis'),

  topProducts: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/top-products'),

  latestOrders: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/latest-orders'),

  dailyLast30Days: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/daily-last-30-days'),

  statusBreakdown: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/status-breakdown'),

  ordersHeatmap: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/orders-heatmap'),

  topSubsidiaries: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/top-subsidiaries'),

  topDeliverymen: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/top-deliverymen'),

  openIssues: () =>
    apiClient.get<ApiResponse<unknown>>('/v1/dashboard/open-issues'),

  pendingSettlements: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/pending-settlements'),

  negativeWallets: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/negative-wallets'),

  last12MonthsOrders: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/last-12-months-orders'),

  onlineDeliverymen: () =>
    apiClient.get<ApiResponse<{ count: number }>>('/v1/dashboard/online-deliverymen'),

  latestTickets: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/latest-tickets'),

  latestAssignments: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/dashboard/latest-assignments'),
};
