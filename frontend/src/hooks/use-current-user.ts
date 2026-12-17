'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchMe } from '@/lib/auth';

// One shared query: every component that calls this reuses the same cached user.
export function useCurrentUser() {
  return useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
    staleTime: 5 * 60 * 1000,
  });
}