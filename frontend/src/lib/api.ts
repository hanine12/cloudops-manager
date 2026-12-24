import axios from 'axios';
import { clearToken, getToken } from './token';

// Where the API lives. In order:
// 1. NEXT_PUBLIC_API_URL, when it was set at build time (local development);
// 2. otherwise the host of the page itself, on port 4000, decided in the browser.
// The second rule lets ONE Docker image run on localhost and on an AWS address
// without being rebuilt.
function apiBaseUrl(): string {
  const fixed = process.env.NEXT_PUBLIC_API_URL;
  if (fixed) return fixed;
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:4000`;
  }
  return 'http://localhost:4000';
}

export const api = axios.create();

// Set the address and send the JWT on every request when the user is logged in.
api.interceptors.request.use((config) => {
  config.baseURL = apiBaseUrl();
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