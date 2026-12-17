import axios from 'axios';
import { api } from './api';
import { clearToken, setToken } from './token';

export type Role = 'ADMIN' | 'DEVOPS' | 'VIEWER';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  createdAt?: string;
}

interface AuthResponse {
  accessToken: string;
  user: User;
}

export async function login(email: string, password: string): Promise<User> {
  const { data } = await api.post<AuthResponse>('/auth/login', {
    email,
    password,
  });
  setToken(data.accessToken);
  return data.user;
}

export async function register(
  name: string,
  email: string,
  password: string,
): Promise<User> {
  const { data } = await api.post<AuthResponse>('/auth/register', {
    name,
    email,
    password,
  });
  setToken(data.accessToken);
  return data.user;
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<User>('/auth/me');
  return data;
}

export function logout() {
  clearToken();
  // Intentional full reload: it clears the in-memory query cache, so the
  // next person who logs in never sees the previous user's data.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign('/login');
}
// Turns any error into one readable sentence for the UI.
// NestJS validation errors come back as an array of messages.
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Cannot reach the server. Check that the API is running.';
    }
    const message = error.response.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
    return `Request failed (${error.response.status}).`;
  }
  return 'Something went wrong.';
}