import { apiClient, ApiResponse, PaginatedResponse } from './client';

export const deliverymanPayoutsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/deliveryman-payouts', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/deliveryman-payouts/${id}`),
  approve: (id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/deliveryman-payouts/${id}/approve`),
  complete: (id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/deliveryman-payouts/${id}/complete`),
  cancel: (id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/deliveryman-payouts/${id}/cancel`),
  generate: (payload: {
    deliveryman_auth_id: number;
    period_start?: string;
    period_end?: string;
    payout_method?: string;
  }) =>
    apiClient.post<ApiResponse<unknown>>('/v1/deliveryman-payouts/generate', payload),
  generateAll: (payload?: { period_start?: string; period_end?: string; payout_method?: string }) =>
    apiClient.post<ApiResponse<unknown>>('/v1/deliveryman-payouts/generate-all', payload ?? {}),
};

export const deliverymanEarningsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/deliveryman-earnings', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/deliveryman-earnings/${id}`),
};
