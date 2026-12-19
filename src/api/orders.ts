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

  tracking: (id: number) =>
    apiClient.get<ApiResponse<OrderTracking>>(`/v1/buy-orders/${id}/tracking`),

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

export interface OrderTracking {
  order: {
    id: number; folio: string; store_status: number; store_status_label: string;
    delivery_status: number; delivery_status_label: string; is_final: boolean;
    payment_method: string; delivery_fee: number; total_amount: number; notes: string;
    created_at: string | null; schedule: OrderSchedule; assigned_at: string | null; accepted_at: string | null; picked_up_at: string | null;
    delivered_at: string | null; cancellation_reason: string;
  };
  items: { name: string; quantity: number; total: number }[];
  store: { name: string; address: string; phone: string; lat: number | null; lng: number | null } | null;
  customer: { name: string; phone: string; address: string; notes: string; lat: number | null; lng: number | null };
  deliveryman: {
    id: number; name: string; phone: string; connection_status: number; vehicle: string | null;
    lat: number | null; lng: number | null; recorded_at: string | null;
    trail: { lat: number; lng: number; at: string }[];
  } | null;
  history: { status: number; type: string; description: string; at: string }[];
  generated_at: string;
}

export interface OrderSchedule {
  is_scheduled: boolean;
  scheduled_for: string | null;
  search_opens_at: string | null;
  search_started_at: string | null;
  label: string;
}
