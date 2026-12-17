import axios from 'axios';
import { useAuthStore } from '@/store/authStore';

// Dev: VITE_API_URL from .env → direct HTTP to PHP backend (CORS already configured).
// Prod: set VITE_API_URL on Vercel build-time env, e.g. https://adminapi.opu.mx/v1/
// Fallback: relative /adminapi (when SPA & API share the same origin).
const API_BASE = import.meta.env.VITE_API_URL || '/adminapi';

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 30_000,
});

// Attach Bearer token on every request
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// On 401 → clear session and redirect to login
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export type PaginatedResponse<T> = {
  items: T[];
  pagination: {
    totalCount: number;
    pageCount: number;
    currentPage: number;
    pageSize: number;
  };
};
