'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { AlertsTabs } from '@/components/alerts-tabs';
import { Pagination } from '@/components/pagination';
import { SeverityBadge } from '@/components/severity-badge';
import {
  EmptyState,
  ErrorState,
  FormError,
  TableSkeleton,
} from '@/components/states';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useDebounce } from '@/hooks/use-debounce';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { formatDateTime, timeAgo } from '@/lib/format';
import { canWrite } from '@/lib/permissions';
import { invalidateData } from '@/lib/query';
import type { Alert, Paginated, Server } from '@/lib/types';

const PAGE_SIZE = 10;
const selectClass = 'h-9 rounded-md border bg-background px-3 text-sm';

export default function AlertsPage() {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [serverId, setServerId] = useState('');
  const debouncedSearch = useDebounce(search);

  // Same query key as the server dropdown of the application form: one shared cache.
  const servers = useQuery({
    queryKey: ['servers', 'options'],
    queryFn: async () =>
      (await api.get<Paginated<Server>>('/servers', { params: { limit: 100 } }))
        .data.data,
  });

  const { data, isPending, isFetching, error, refetch, dataUpdatedAt } = useQuery({
    queryKey: [
      'alerts',
      { page, search: debouncedSearch, status, severity, serverId },
    ],
    queryFn: async () => {
      const { data } = await api.get<Paginated<Alert>>('/alerts', {
        params: {
          page,
          limit: PAGE_SIZE,
          // Empty strings would be rejected by the API: send nothing instead.
          search: debouncedSearch || undefined,
          status: status || undefined,
          severity: severity || undefined,
          serverId: serverId || undefined,
        },
      });
      return data;
    },
    placeholderData: keepPreviousData,
    // New incidents appear by themselves (the simulator samples every 10 seconds).
    refetchInterval: 15_000,
  });

  const resolve = useMutation({
    mutationFn: (id: number) => api.patch(`/alerts/${id}/resolve`),
    // Refresh in every case: if somebody else resolved it first, we see it.
    onSettled: () => invalidateData(queryClient),
  });

  function resetPage<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  const showActions = canWrite(user?.role);

  let content: ReactNode;
  if (isPending) {
    content = <TableSkeleton />;
  } else if (error || !data) {
    content = <ErrorState message={errorMessage(error)} onRetry={refetch} />;
  } else if (data.data.length === 0) {
    content = <EmptyState>No incident matches your filters.</EmptyState>;
  } else {
    content = (
      <div
        className={`overflow-x-auto rounded-md border transition-opacity ${
          isFetching ? 'opacity-60' : ''
        }`}
      >
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Severity</th>
              <th className="px-4 py-3 font-medium">Incident</th>
              <th className="px-4 py-3 font-medium">Rule</th>
              <th className="px-4 py-3 font-medium">Opened</th>
              <th className="px-4 py-3 font-medium">Status</th>
              {showActions && (
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.data.map((incident) => (
              <tr key={incident.id}>
                <td className="px-4 py-3">
                  <SeverityBadge severity={incident.severity} />
                </td>
                <td className="px-4 py-3">
                  <div>{incident.message}</div>
                  <Link
                    href={`/servers/${incident.server.id}`}
                    className="text-xs text-muted-foreground hover:text-primary hover:underline"
                  >
                    {incident.server.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-xs">
                  {incident.rule.metric} above {incident.rule.threshold}%
                </td>
                <td className="px-4 py-3">
                  <div>{timeAgo(incident.createdAt, dataUpdatedAt)}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatDateTime(incident.createdAt)}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={incident.status} />
                  {incident.resolvedAt && (
                    <div className="mt-1 text-xs text-muted-foreground">
                      {formatDateTime(incident.resolvedAt)}
                    </div>
                  )}
                </td>
                {showActions && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      {incident.status === 'OPEN' && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={resolve.isPending}
                          onClick={() => resolve.mutate(incident.id)}
                        >
                          {resolve.isPending && resolve.variables === incident.id
                            ? 'Resolving…'
                            : 'Resolve'}
                        </Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Alerts</h1>
        <p className="text-sm text-muted-foreground">
          Incidents opened by your alert rules, newest first. An incident stays open until
          someone resolves it.
        </p>
      </div>

      <AlertsTabs />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Input
          aria-label="Search incidents"
          placeholder="Search the message"
          className="sm:max-w-xs"
          value={search}
          onChange={(e) => resetPage(setSearch)(e.target.value)}
        />
        <select
          aria-label="Filter by status"
          className={selectClass}
          value={status}
          onChange={(e) => resetPage(setStatus)(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="OPEN">Open</option>
          <option value="RESOLVED">Resolved</option>
        </select>
        <select
          aria-label="Filter by severity"
          className={selectClass}
          value={severity}
          onChange={(e) => resetPage(setSeverity)(e.target.value)}
        >
          <option value="">All severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        <select
          aria-label="Filter by server"
          className={selectClass}
          value={serverId}
          onChange={(e) => resetPage(setServerId)(e.target.value)}
        >
          <option value="">All servers</option>
          {servers.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {resolve.isError && <FormError message={errorMessage(resolve.error)} />}

      {content}

      {data && (
        <Pagination meta={data.meta} onPageChange={setPage} disabled={isFetching} />
      )}
    </div>
  );
}