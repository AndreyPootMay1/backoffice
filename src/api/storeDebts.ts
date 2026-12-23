import { apiClient, ApiResponse, PaginatedResponse } from './client';

export interface HeldId {
  id: number;
  buy_order_id: number;
  deliveryman_auth_id: number;
  deliveryman_name?: string;
  subsidiary_id: number;
  subsidiary_name?: string;
  total_due: number | string;
  remaining: number | string;
  id_held_at: number;
}

export interface OwedByDeliveryman {
  id: number;
  buy_order_id: number;
  deliveryman_auth_id: number;
  deliveryman_name?: string;
  subsidiary_id: number;
  subsidiary_name?: string;
  total_due: number | string;
  remaining: number | string;
  id_held: boolean | number;
}

export interface OwedToDeliveryman {
  id: number;
  buy_order_id: number;
  buy_order_folio?: string;
  subsidiary_id: number;
  subsidiary_name?: string;
  deliveryman_auth_id: number;
  deliveryman_name?: string;
  amount: number | string;
  status: string | number;
  status_label?: string;
}

export interface StoreBalances {
  owed_by_deliverymen: OwedByDeliveryman[];
  owed_by_deliverymen_total: number | string;
  owed_to_deliverymen: OwedToDeliveryman[];
  owed_to_deliverymen_total: number | string;
}

export interface CancellationCharge {
  id: number;
  buy_order_id: number;
  buy_order_folio?: string;
  customer_auth_id: number;
  type: 'late_cancellation' | 'customer_absent';
  type_label?: string;
  amount: number | string;
  demand_level_code?: string | null;
  status: 'pending' | 'charged' | 'waived';
  status_label?: string;
  reason?: string | null;
  created_at: number;
}

export const heldIdsApi = {
  list: () => apiClient.get<ApiResponse<HeldId[]>>('/v1/held-ids'),
  returnId: (id: number) => apiClient.post<ApiResponse<unknown>>(`/v1/held-ids/${id}/return`),
};

export const storeBalancesApi = {
  get: () => apiClient.get<ApiResponse<StoreBalances>>('/v1/store-balances'),
};

export const cancellationChargesApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<CancellationCharge>>>('/v1/cancellation-charges', { params }),
  waive: (id: number) => apiClient.post<ApiResponse<unknown>>(`/v1/cancellation-charges/${id}/waive`),
  markCharged: (id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/cancellation-charges/${id}/mark-charged`),
};

export const money = (v: number | string | null | undefined): string => `$${Number(v ?? 0).toFixed(2)}`;

export const errorMessage = (err: unknown): string =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Error en la operación';
