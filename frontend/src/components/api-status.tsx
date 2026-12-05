'use client';

import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { api } from '@/lib/api';

// Smoke test: any HTTP answer (even 401) proves the API is reachable and
// CORS works. Only a network error or a CORS block counts as "down".
async function checkApi(): Promise<'up' | 'down'> {
  try {
    await api.get('/projects');
    return 'up';
  } catch (error) {
    return axios.isAxiosError(error) && error.response ? 'up' : 'down';
  }
}

export function ApiStatus() {
  const { data, isLoading } = useQuery({
    queryKey: ['api-status'],
    queryFn: checkApi,
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Checking the API…</p>;
  }

  return data === 'up' ? (
    <p className="text-sm font-medium text-green-600">API reachable ✓</p>
  ) : (
    <p className="text-sm font-medium text-red-600">API unreachable ✗</p>
  );
}