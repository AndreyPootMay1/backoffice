import { apiClient, ApiResponse, PaginatedResponse } from './client';

export const deliveryIssuesApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/delivery-issues', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/delivery-issues/${id}`),
  resolve: (id: number, resolution_status: string, resolution_notes?: string) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/delivery-issues/${id}/resolve`, { resolution_status, resolution_notes }),
};

export const deliveryContactLogsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/delivery-contact-logs', { params }),
};

export const orderCancellationReasonsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/order-cancellation-reasons', { params }),
  create: (data: unknown) => apiClient.post('/v1/order-cancellation-reasons', data),
  update: (id: number, data: unknown) => apiClient.put(`/v1/order-cancellation-reasons/${id}`, data),
  delete: (id: number) => apiClient.delete(`/v1/order-cancellation-reasons/${id}`),
};
