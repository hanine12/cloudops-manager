import axios from 'axios';
import { clearToken, getToken } from './token';

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
});

// Send the JWT on every request when the user is logged in.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// An expired or invalid token (401) logs the user out and sends them to login.
// Login and register are excluded: a wrong password is also a 401.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      typeof window !== 'undefined'
    ) {
      const url = error.config?.url ?? '';
      const isAuthCall =
        url.startsWith('/auth/login') || url.startsWith('/auth/register');
      if (!isAuthCall) {
        clearToken();
        if (!window.location.pathname.startsWith('/login')) {
          // Intentional full reload: this code runs outside React (no router)
          // and a fresh load also clears the in-memory query cache.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign('/login');
        }
      }
    }
    return Promise.reject(error);
  },
);