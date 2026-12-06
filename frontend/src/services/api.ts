import axios from 'axios';

const DEFAULT_API_BASE_URL = import.meta.env.PROD
  ? 'https://edupilot-ai-8saz.onrender.com/api'
  : '/api';
const API_BASE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, '');

export const TOKEN_KEY = 'edupilot_token';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 180000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface ApiErrorPayload {
  message: string;
  code?: string;
  details?: unknown;
}

export function extractApiError(error: unknown): ApiErrorPayload {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; error?: string; code?: string; details?: unknown }
      | undefined;
    return {
      message:
        data?.message ||
        data?.error ||
        error.message ||
        'An unexpected network error occurred.',
      code: data?.code,
      details: data?.details,
    };
  }
  if (error instanceof Error) {
    return { message: error.message };
  }
  return { message: 'An unexpected error occurred.' };
}
