import { apiClient, ApiResponse, PaginatedResponse } from './client';

export interface BuyOrder {
  id: number;
  buy_order_folio: string;
  subsidiary_id: number;
  subsidiary_name: string | null;
  order_store_status: number;
  order_deliveryman_status: number;
  payment_total: number | null;
  payment_method: string | null;
  created_at: string;
}

export interface OrdersFilters {
  page?: number;
  'per-page'?: number;
  'BuyOrdersSearch[order_store_status]'?: number;
  'BuyOrdersSearch[order_deliveryman_status]'?: number;
  'BuyOrdersSearch[subsidiary_id]'?: number;
}

export const ordersApi = {
  list: (params?: OrdersFilters) =>
    apiClient.get<ApiResponse<PaginatedResponse<BuyOrder>>>('/v1/buy-orders', { params }),

  view: (id: number) =>
    apiClient.get<ApiResponse<BuyOrder>>(`/v1/buy-orders/${id}`),

  changeStatus: (id: number, status: string, reason?: string) =>
    apiClient.put<ApiResponse<BuyOrder>>(`/v1/buy-orders/${id}/status`, { status, reason }),

  markDeliveryFailed: (id: number, reason: string, compensate_deliveryman: boolean) =>
    apiClient.post<ApiResponse<{ manual_refund_required: boolean }>>(`/v1/buy-orders/${id}/mark-delivery-failed`, { reason, compensate_deliveryman }),

  assignDeliveryman: (id: number, deliveryman_auth_id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/buy-orders/${id}/assign-deliveryman`, { deliveryman_auth_id }),

  receipt: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/buy-orders/${id}/receipt`),

  delete: (id: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/buy-orders/${id}`),

  deliverymenList: () =>
    apiClient.get<ApiResponse<unknown[]>>('/v1/buy-orders/deliverymen-list'),
};
