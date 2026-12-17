import { apiClient, ApiResponse, PaginatedResponse } from './client';

// ─── Generic resource factory ────────────────────────────────────────────────
function crudResource<T>(path: string) {
  const p = `/v1${path}`;
  return {
    list: (params?: Record<string, unknown>) =>
      apiClient.get<ApiResponse<PaginatedResponse<T>>>(p, { params }),
    view: (id: number) =>
      apiClient.get<ApiResponse<T>>(`${p}/${id}`),
    create: (data: Partial<T>) =>
      apiClient.post<ApiResponse<T>>(p, data),
    update: (id: number, data: Partial<T>) =>
      apiClient.put<ApiResponse<T>>(`${p}/${id}`, data),
    delete: (id: number) =>
      apiClient.delete<ApiResponse<{ deleted: boolean }>>(`${p}/${id}`),
  };
}

function inactivatable<T>(path: string) {
  const p = `/v1${path}`;
  return {
    ...crudResource<T>(path),
    inactivate: (id: number) =>
      apiClient.put<ApiResponse<T>>(`${p}/${id}/inactivate`),
    reactivate: (id: number) =>
      apiClient.put<ApiResponse<T>>(`${p}/${id}/reactivate`),
  };
}

export const customersApi = {
  ...inactivatable('/customers'),
  forceLogout: (id: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/customers/${id}/force-logout`),
};

export const deliverymenApi = {
  ...inactivatable('/deliverymen'),
  wallet: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/deliverymen/${id}/wallet`),
  walletRecharge: (id: number, amount: number, note?: string) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/deliverymen/${id}/wallet/recharge`, { amount, note }),
  walletAdjust: (id: number, amount: number, note?: string) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/deliverymen/${id}/wallet/adjust`, { amount, note }),
  forceLogout: (id: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/deliverymen/${id}/force-logout`),
  updateProfile: (id: number, data: Record<string, unknown>) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/deliverymen/${id}/profile`, data),
  verifyDocument: (documentId: number, verification_status: string, rejection_reason?: string) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/deliverymen/documents/${documentId}/verify`, { verification_status, rejection_reason }),
  verifyVehicle: (vehicleId: number, verification_status: string) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/deliverymen/vehicles/${vehicleId}/verify`, { verification_status }),
};

export interface DuplicateSubsidiaryPayload {
  name: string;
  email?: string;
  phone_number?: string;
  whatsapp_number?: string;
  latitude: number;
  longitude: number;
}

export interface DuplicateSubsidiaryResult {
  subsidiary: { id: number; name: string };
  subsidiary_id: number;
  products_copied: number;
  files_copied: number;
  files_missing: number;
}

export const subsidiariesApi = {
  ...crudResource('/subsidiaries'),
  products: (id: number) =>
    apiClient.get<ApiResponse<unknown[]>>(`/v1/subsidiaries/${id}/products`),
  uploadImage: (id: number, file: File, type: 'logo' | 'banner' | 'location' = 'logo') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('type', type);
    return apiClient.post<ApiResponse<{ type: string; file_path: string; url: string }>>(
      `/v1/subsidiaries/${id}/upload-image`,
      fd,
    );
  },
  checkName: (name: string) =>
    apiClient.get<ApiResponse<{ exists: boolean }>>('/v1/subsidiaries/check-name', { params: { name } }),
  duplicate: (id: number, data: DuplicateSubsidiaryPayload) =>
    apiClient.post<ApiResponse<DuplicateSubsidiaryResult>>(`/v1/subsidiaries/${id}/duplicate`, data),
  wallet: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/subsidiaries/${id}/wallet`),
  walletRecharge: (id: number, amount: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/subsidiaries/${id}/wallet/recharge`, { amount }),
  walletAdjust: (id: number, amount: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/subsidiaries/${id}/wallet/adjust`, { amount }),
};

export const partnersApi = {
  ...inactivatable('/partners'),
  enable: (id: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/partners/${id}/enable`),
  disable: (id: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/partners/${id}/disable`),
  forceLogout: (id: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/partners/${id}/force-logout`),
  updateProfile: (id: number, data: Record<string, unknown>) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/partners/${id}/profile`, data),
  addSubsidiary: (id: number, subsidiary_id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/partners/${id}/subsidiaries`, { subsidiary_id }),
  removeSubsidiary: (id: number, subsidiaryId: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/partners/${id}/subsidiaries/${subsidiaryId}`),
};

export const supportApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/support-tickets', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/support-tickets/${id}`),
  sendMessage: (id: number, message: string) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/support-tickets/${id}/message`, { message }),
  updateStatus: (id: number, status: number) =>
    apiClient.put<ApiResponse<unknown>>(`/v1/support-tickets/${id}/status`, { status }),
  attachment: (messageId: number) =>
    apiClient.get(`/v1/support-tickets/messages/${messageId}/attachment`, { responseType: 'blob' }),
};

export const settingsApi = {
  get: () =>
    apiClient.get<ApiResponse<Record<string, unknown>>>('/v1/settings'),
  update: (data: Record<string, unknown>) =>
    apiClient.put<ApiResponse<Record<string, unknown>>>('/v1/settings', data),
  toggleRainyDay: (rainy_day: 0 | 1) =>
    apiClient.post<ApiResponse<unknown>>('/v1/settings/toggle-rainy-day', { rainy_day }),
};

export const productsApi = {
  ...crudResource('/products'),
  uploadImage: (id: number, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiClient.post<ApiResponse<{ file_path: string; image_url: string }>>(
      `/v1/products/${id}/image`,
      fd,
    );
  },
  photos: (id: number) =>
    apiClient.get<ApiResponse<unknown[]>>(`/v1/products/${id}/photos`),
  addPhoto: (id: number, file: File, description?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    if (description) fd.append('description', description);
    return apiClient.post<ApiResponse<unknown>>(`/v1/products/${id}/photos`, fd);
  },
  deletePhoto: (photoId: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/products/photos/${photoId}`),
  export: (params?: Record<string, unknown>) =>
    apiClient.get(`/v1/products/export`, { params, responseType: 'blob' }),
  downloadTemplate: () =>
    apiClient.get(`/v1/products/download-template`, { responseType: 'blob' }),
  importProducts: (file: File) => {
    const fd = new FormData();
    fd.append('import_file', file);
    return apiClient.post<ApiResponse<{ created: number; updated: number; errors?: string[] }>>(
      `/v1/products/import`,
      fd,
    );
  },
  taxes: (id: number) =>
    apiClient.get<ApiResponse<unknown[]>>(`/v1/products/${id}/taxes`),
  addTax: (id: number, tax_fee_id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/products/${id}/taxes`, { tax_fee_id }),
  removeTax: (linkId: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/products/taxes/${linkId}`),
};

export const productCategoriesApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/product-categories', { params }),
  create: (data: unknown) => apiClient.post('/v1/product-categories', data),
  update: (id: number, data: unknown) => apiClient.put(`/v1/product-categories/${id}`, data),
  delete: (id: number) => apiClient.delete(`/v1/product-categories/${id}`),
};

export const catalogsApi = {
  ...crudResource('/catalogs'),
  inactivate: (id: number) => apiClient.put(`/v1/catalogs/${id}/inactivate`),
  reactivate: (id: number) => apiClient.put(`/v1/catalogs/${id}/reactivate`),
  types: () => apiClient.get<ApiResponse<CatalogType[]>>('/v1/catalogs/types'),
};

export interface CatalogType {
  id: number;
  catalog_type: number;
  singular_name: string;
  plural_name: string;
  order_menu: number;
}

export const currenciesApi = {
  list: () => apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/currencies'),
  view: (id: number) => apiClient.get<ApiResponse<unknown>>(`/v1/currencies/${id}`),
  create: (data: unknown) => apiClient.post('/v1/currencies', data),
  update: (id: number, data: unknown) => apiClient.put(`/v1/currencies/${id}`, data),
  delete: (id: number) => apiClient.delete(`/v1/currencies/${id}`),
  inactivate: (id: number) => apiClient.put(`/v1/currencies/${id}/inactivate`),
  reactivate: (id: number) => apiClient.put(`/v1/currencies/${id}/reactivate`),
};

export const taxesFeesApi = {
  list: () => apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/taxes-fees'),
  create: (data: unknown) => apiClient.post('/v1/taxes-fees', data),
  update: (id: number, data: unknown) => apiClient.put(`/v1/taxes-fees/${id}`, data),
  delete: (id: number) => apiClient.delete(`/v1/taxes-fees/${id}`),
};

export const deliveryRatesApi = {
  list: () => apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/delivery-rates'),
  create: (data: unknown) => apiClient.post('/v1/delivery-rates', data),
  update: (id: number, data: unknown) => apiClient.put(`/v1/delivery-rates/${id}`, data),
  delete: (id: number) => apiClient.delete(`/v1/delivery-rates/${id}`),
};

export interface Promotion {
  id: number;
  subsidiary_id: number;
  subsidiary_name?: string | null;
  title: string;
  description?: string | null;
  price?: string | number | null;
  file_name?: string | null;
  file_path?: string | null;
  image_url?: string | null;
  sort_number: number;
  active: number;
  created_at?: string;
  updated_at?: string;
}

export const promotionsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<Promotion>>>('/v1/promotions', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<Promotion>>(`/v1/promotions/${id}`),
  create: (data: Partial<Promotion>) =>
    apiClient.post<ApiResponse<Promotion>>('/v1/promotions', data),
  update: (id: number, data: Partial<Promotion>) =>
    apiClient.put<ApiResponse<Promotion>>(`/v1/promotions/${id}`, data),
  delete: (id: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/promotions/${id}`),
  uploadImage: (id: number, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiClient.post<ApiResponse<Promotion>>(`/v1/promotions/${id}/upload-image`, fd);
  },
  reorder: (items: { id: number; sort_number: number }[]) =>
    apiClient.post<ApiResponse<{ updated: number }>>('/v1/promotions/reorder', { items }),
};

export const exchangeRatesApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/exchange-rates', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/exchange-rates/${id}`),
  create: (data: unknown) => apiClient.post('/v1/exchange-rates', data),
  update: (id: number, data: unknown) => apiClient.put(`/v1/exchange-rates/${id}`, data),
  inactivate: (id: number) => apiClient.put(`/v1/exchange-rates/${id}/inactivate`),
  reactivate: (id: number) => apiClient.put(`/v1/exchange-rates/${id}/reactivate`),
};

export const deliverymanWalletPaymentsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/deliveryman-wallet-payments', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/deliveryman-wallet-payments/${id}`),
  create: (data: unknown) => apiClient.post('/v1/deliveryman-wallet-payments', data),
};

export const subsidiaryWalletPaymentsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/subsidiary-wallet-payments', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/subsidiary-wallet-payments/${id}`),
  create: (data: unknown) => apiClient.post('/v1/subsidiary-wallet-payments', data),
};

export const shoppingCartsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/shopping-carts', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/shopping-carts/${id}`),
  delete: (id: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/shopping-carts/${id}`),
};

export const usersApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/users', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/users/${id}`),
  create: (data: unknown) => apiClient.post('/v1/users', data),
  update: (id: number, data: unknown) => apiClient.put(`/v1/users/${id}`, data),
  block: (id: number) => apiClient.put(`/v1/users/${id}/block`),
  unblock: (id: number) => apiClient.put(`/v1/users/${id}/unblock`),
};

export const deliverymanCashPaymentsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/deliveryman-cash-payments', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/deliveryman-cash-payments/${id}`),
  confirm: (id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/deliveryman-cash-payments/${id}/confirm`),
  cancel: (id: number) =>
    apiClient.post<ApiResponse<unknown>>(`/v1/deliveryman-cash-payments/${id}/cancel`),
  delete: (id: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/deliveryman-cash-payments/${id}`),
};

export const subcategoriesApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<unknown>>>('/v1/subcategories', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<unknown>>(`/v1/subcategories/${id}`),
  create: (data: unknown) => apiClient.post('/v1/subcategories', data),
  update: (id: number, data: unknown) => apiClient.put(`/v1/subcategories/${id}`, data),
  delete: (id: number) => apiClient.delete(`/v1/subcategories/${id}`),
};

export interface CashTerminal {
  id: number;
  subsidiary_id: number;
  terminal_code: string;
  terminal_name?: string | null;
  max_cashier_shift?: number;
  actual_cashier_shift?: number;
  cashier_shift_id?: string | null;
  payment_folio_number?: number;
  restart_folio_every?: number;
  active: number;
}

export interface CashMovement {
  id: number;
  shift_closing_id?: number | null;
  movement_type: number;
  amount: number;
  reference_type?: string | null;
  currency_code?: string | null;
  exchange_rate?: number | null;
  created_at?: string;
}

export interface OtherMovement {
  id: number;
  shift_closing_id?: number | null;
  movement_type: number;
  movement_date?: string | null;
  payment_form?: string | null;
  currency_code?: string | null;
  exchange_rate?: number | null;
  amount: number;
  reference?: string | null;
  account?: string | null;
}

export interface CashShift {
  id: number;
  terminal_id: number;
  terminal_code?: string | null;
  subsidiary_id?: number | null;
  cashier_shift_id?: string | null;
  currency_code?: string | null;
  cash_shift?: number;
  shift_date?: string | null;
  earnings_cash?: number;
  earnings_non_cash?: number;
  incomes?: number;
  expenses?: number;
  cash_on_hand?: number;
  actual_balance?: number;
  margin?: number;
  comments?: string | null;
  status: number;
  status_name?: string;
}

export interface CashShiftDetail {
  shift: CashShift;
  totals: {
    earnings_cash: number;
    earnings_non_cash: number;
    incomes: number;
    expenses: number;
    actual_balance: number;
  };
  balance_sheets: Array<{
    denomination: number;
    quantity: number;
    currency_code?: string | null;
    exchange_rate?: number | null;
  }>;
  cash_movements: CashMovement[];
  other_movements: OtherMovement[];
  payments: Array<Record<string, unknown>>;
}

export const cashTerminalsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<CashTerminal>>>('/v1/cash-terminals', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<CashTerminal>>(`/v1/cash-terminals/${id}`),
  create: (data: Partial<CashTerminal>) =>
    apiClient.post<ApiResponse<CashTerminal>>('/v1/cash-terminals', data),
  update: (id: number, data: Partial<CashTerminal>) =>
    apiClient.put<ApiResponse<CashTerminal>>(`/v1/cash-terminals/${id}`, data),
  inactivate: (id: number) =>
    apiClient.post<ApiResponse<CashTerminal>>(`/v1/cash-terminals/${id}/inactivate`),
  reactivate: (id: number) =>
    apiClient.post<ApiResponse<CashTerminal>>(`/v1/cash-terminals/${id}/reactivate`),
};

export const cashShiftsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<CashShift>>>('/v1/cash-shifts', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<CashShiftDetail>>(`/v1/cash-shifts/${id}`),
  close: (id: number, data: unknown) =>
    apiClient.post<ApiResponse<CashShift>>(`/v1/cash-shifts/${id}/close`, data),
};

export const cashMovementsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<CashMovement>>>('/v1/cash-movements', { params }),
  create: (data: unknown) => apiClient.post<ApiResponse<CashMovement>>('/v1/cash-movements', data),
  delete: (id: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/cash-movements/${id}`),
};

export const otherMovementsApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<OtherMovement>>>('/v1/other-movements', { params }),
  create: (data: unknown) => apiClient.post<ApiResponse<OtherMovement>>('/v1/other-movements', data),
  delete: (id: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/other-movements/${id}`),
};

export const deliverymanDeviceTokensApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<DeviceToken>>>('/v1/deliveryman-device-tokens', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<DeviceToken>>(`/v1/deliveryman-device-tokens/${id}`),
  delete: (id: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/deliveryman-device-tokens/${id}`),
  sendNotification: (data: { deliveryman_auth_ids?: number[]; title: string; body: string; data?: Record<string, string> }) =>
    apiClient.post<ApiResponse<SendNotificationResult>>('/v1/deliveryman-device-tokens/send-notification', data),
};

export const partnerDeviceTokensApi = {
  list: (params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<PaginatedResponse<PartnerDeviceToken>>>('/v1/partner-device-tokens', { params }),
  view: (id: number) =>
    apiClient.get<ApiResponse<PartnerDeviceToken>>(`/v1/partner-device-tokens/${id}`),
  delete: (id: number) =>
    apiClient.delete<ApiResponse<{ deleted: boolean }>>(`/v1/partner-device-tokens/${id}`),
  sendNotification: (data: { partner_auth_ids?: number[]; title: string; body: string; data?: Record<string, string> }) =>
    apiClient.post<ApiResponse<SendNotificationResult>>('/v1/partner-device-tokens/send-notification', data),
};

export interface PartnerDeviceToken {
  id: number;
  partner_auth_id: number;
  partner_profile_id: number;
  full_name?: string;
  token: string;
  platform?: string;
  device_id?: string;
  app_version?: string;
  last_seen_at?: string;
  active: number;
  created_at?: string;
}

export interface DeviceToken {
  id: number;
  deliveryman_auth_id: number;
  deliveryman_profile_id: number;
  full_name?: string;
  token: string;
  platform?: string;
  device_id?: string;
  app_version?: string;
  last_seen_at?: string;
  active: number;
  created_at?: string;
}

export interface SendNotificationResult {
  sent: number;
  failed: number;
  deactivated: number;
  total_tokens?: number;
  per_deliveryman?: Record<string, { sent: number; failed: number; deactivated: number }>;
}

export const logsApi = {
  apps: () =>
    apiClient.get<ApiResponse<Record<string, string>>>('/v1/logs/apps'),
  list: (app: string, params?: Record<string, unknown>) =>
    apiClient.get<ApiResponse<Record<string, unknown>>>('/v1/logs', { params: { app, ...params } }),
  flush: (app: string) =>
    apiClient.post<ApiResponse<{ message: string; bytes: number }>>('/v1/logs/flush', { app }),
  queue: (lines = 500) =>
    apiClient.get<ApiResponse<QueueLogPayload>>('/v1/logs/queue', { params: { lines } }),
  flushQueue: () =>
    apiClient.post<ApiResponse<{ message: string; bytes: number }>>('/v1/logs/queue/flush'),
};

export interface QueueLogPayload {
  logFile: string;
  fileExists: boolean;
  fileSize: number;
  fileSizeHuman: string;
  total: number;
  lines: string[];
}
