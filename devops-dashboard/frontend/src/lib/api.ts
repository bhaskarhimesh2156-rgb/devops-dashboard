import axios from 'axios';

// Local dev: leave VITE_API_BASE_URL unset — the Vite dev proxy forwards
// /api to localhost:8000 so everything is same-origin. In production the
// frontend (Vercel) and backend (Render/Railway) are different domains,
// so VITE_API_BASE_URL must point at the deployed backend; withCredentials
// plus the backend's CORS_ORIGINS allowlist make cross-site cookies work.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
});

let isRefreshing = false;
let pendingRequests: Array<() => void> = [];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const url: string = original?.url || '';

    // Don't try to refresh the refresh call itself or the login/signup calls.
    if (status === 401 && !original._retry && !url.includes('/auth/refresh') && !url.includes('/auth/login') && !url.includes('/auth/signup')) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          pendingRequests.push(() => resolve(api(original)));
        });
      }
      original._retry = true;
      isRefreshing = true;
      try {
        await api.post('/auth/refresh');
        pendingRequests.forEach((cb) => cb());
        pendingRequests = [];
        return api(original);
      } catch (refreshError) {
        pendingRequests = [];
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);
