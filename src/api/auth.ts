import { apiClient, ApiResponse } from './client';

export interface LoginPayload {
  login: string;
  password: string;
}

export interface AuthData {
  token: string;
  user: {
    id: number;
    username: string;
    email: string;
    roles: string;
    /** Ausentes en sesiones iniciadas antes de que el servidor los enviara. */
    is_super_admin?: boolean;
    permissions?: string[];
  };
}

export const authApi = {
  login: (payload: LoginPayload) =>
    apiClient.post<ApiResponse<AuthData>>('/v1/auth/login', payload),

  logout: () =>
    apiClient.post<ApiResponse<{ message: string }>>('/v1/auth/logout'),

  me: () =>
    apiClient.get<ApiResponse<AuthData['user']>>('/v1/auth/me'),
};
