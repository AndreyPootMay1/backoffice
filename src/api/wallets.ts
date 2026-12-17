import { apiClient, ApiResponse, PaginatedResponse } from './client';

export interface DeliverymanWallet {
  id: number;
  deliveryman_auth_id: number;
  balance: number;
  active: number;
  full_name: string | null;
  phone_number: string | null;
  email: string | null;
}

export interface SubsidiaryWallet {
  id: number;
  subsidiary_id: number;
  balance: number;
  active: number;
  subsidiary_name: string | null;
}

export const walletsApi = {
  deliverymen: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<DeliverymanWallet>>>('/v1/deliveryman-wallets', { params }),

  rechargeDeliveryman: (id: number, amount: number, note?: string) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/deliverymen/${id}/wallet/recharge`, { amount, note }),

  adjustDeliveryman: (id: number, amount: number, note?: string) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/deliverymen/${id}/wallet/adjust`, { amount, note }),

  subsidiaries: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<SubsidiaryWallet>>>('/v1/subsidiary-wallets', { params }),

  rechargeSubsidiary: (id: number, amount: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/subsidiaries/${id}/wallet/recharge`, { amount }),

  adjustSubsidiary: (id: number, amount: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/subsidiaries/${id}/wallet/adjust`, { amount }),
};
