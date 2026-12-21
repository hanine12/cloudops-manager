import type { QueryClient } from '@tanstack/react-query';

// After any write we refresh every cached list, detail and counter.
// It is simple and safe: the data is small and each page only refetches
// the queries it is currently showing.
const ROOTS = [
  'projects',
  'project',
  'servers',
  'server',
  'environments',
  'applications',
  'teams',
  'team',
  'alerts',
  'alert-rules',
  'dashboard',
  'count',
];

export function invalidateData(queryClient: QueryClient) {
  return Promise.all(
    ROOTS.map((root) => queryClient.invalidateQueries({ queryKey: [root] })),
  );
}