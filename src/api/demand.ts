import { apiClient, ApiResponse } from './client';

export type RainIntensity = string;

export interface DemandRule {
  id: number;
  km_minutes: number;
  rain_extra_km_minutes: number;
  rain_min_intensity: string;
  slack_minutes: number;
  peak_extra_minutes: number;
  prev_stops_counted: number;
  max_pickup_minutes: number | null;
  max_orders: number;
  max_orders_same_store: number;
  max_mixed_stores: number;
  require_pickup_before_next: number;
  assign_when_remaining_minutes: number | null;
  assign_on_arrival_at_customer: number;
  store_preference: number;
  transfer_only: number;
  non_cancellable: number;
  cancellation_fee: number;
  low_priority_blocked: number;
  store_must_accept: number;
  store_accept_seconds: number;
  active: number;
}

export interface DemandState {
  level: string;
  name: string;
  rain_intensity: string;
  source: string;
  notes: string | null;
  since: number | null;
  set_by: number | null;
  is_peak: boolean;
  rules: Partial<DemandRule>;
  level_labels: Record<string, string>;
  rain_labels: Record<string, string>;
}

export interface DemandHistoryItem {
  id: number;
  level: string | null;
  name: string | null;
  rain_intensity: string;
  source: string;
  notes: string | null;
  set_by: number | null;
  starts_at: number;
  ends_at: number | null;
}

export interface DemandLevelRule {
  level: string;
  name: string;
  rank: number;
  rule: DemandRule | null;
}

export interface PeakWindow {
  id: number;
  days: string;
  start_time: string;
  end_time: string;
  active: number;
}

export type PeakWindowPayload = Pick<PeakWindow, 'days' | 'start_time' | 'end_time'> & { active?: number };

export const demandApi = {
  state: () => apiClient.get<ApiResponse<DemandState>>('/v1/demand/state'),
  setState: (data: { level: string; rain_intensity: string; notes?: string }) =>
    apiClient.post<ApiResponse<{ changed: boolean; state: DemandState }>>('/v1/demand/state', data),
  history: () => apiClient.get<ApiResponse<DemandHistoryItem[]>>('/v1/demand/history'),
  rules: () =>
    apiClient.get<ApiResponse<{ rules: DemandLevelRule[]; rain_labels: Record<string, string> }>>('/v1/demand/rules'),
  updateRule: (id: number, data: Partial<DemandRule>) =>
    apiClient.put<ApiResponse<DemandRule>>(`/v1/demand/rules/${id}`, data),
  peakWindows: () => apiClient.get<ApiResponse<PeakWindow[]>>('/v1/demand/peak-windows'),
  createPeakWindow: (data: PeakWindowPayload) =>
    apiClient.post<ApiResponse<PeakWindow>>('/v1/demand/peak-windows', data),
  updatePeakWindow: (id: number, data: Partial<PeakWindowPayload>) =>
    apiClient.put<ApiResponse<PeakWindow>>(`/v1/demand/peak-windows/${id}`, data),
  deletePeakWindow: (id: number) =>
    apiClient.delete<ApiResponse<{ id: number; active: number }>>(`/v1/demand/peak-windows/${id}`),
};
