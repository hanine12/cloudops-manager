'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { DeleteButton } from '@/components/delete-button';
import { Pagination } from '@/components/pagination';
import { ServerFormDialog } from '@/components/server-form';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useDebounce } from '@/hooks/use-debounce';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { canDelete, canWrite } from '@/lib/permissions';
import type { Paginated, Server } from '@/lib/types';

const PAGE_SIZE = 10;

export default function ServersPage() {
  const { data: user } = useCurrentUser();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Server | null>(null);
  const debouncedSearch = useDebounce(search);

  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ['servers', { page, search: debouncedSearch, status }],
    queryFn: async () => {
      const { data } = await api.get<Paginated<Server>>('/servers', {
        params: {
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
          status: status || undefined,
        },
      });
      return data;
    },
    placeholderData: keepPreviousData,
  });

  // If we just deleted the last row of a page, step back one page.
  function afterDelete() {
    if ((data?.data.length ?? 0) <= 1 && page > 1) setPage(page - 1);
  }

  const showActions = canWrite(user?.role) || canDelete(user?.role);

  let content: ReactNode;
  if (isPending) {
    content = <TableSkeleton />;
  } else if (error || !data) {
    content = <ErrorState message={errorMessage(error)} onRetry={refetch} />;
  } else if (data.data.length === 0) {
    content = <EmptyState>No servers match your filters.</EmptyState>;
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
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Project</th>
              <th className="px-4 py-3 font-medium">Provider / region</th>
              <th className="px-4 py-3 font-medium">Specs</th>
              <th className="px-4 py-3 font-medium">IP</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Apps</th>
              {showActions && (
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.data.map((server) => (
              <tr key={server.id}>
                <td className="px-4 py-3 font-medium">
                  <Link
                    href={`/servers/${server.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {server.name}
                  </Link>
                </td>
                <td className="px-4 py-3">{server.project.name}</td>
                <td className="px-4 py-3">
                  {server.provider}
                  <div className="text-xs text-muted-foreground">
                    {server.region}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {server.cpu} vCPU / {server.ram} GB RAM
                  <div className="text-xs text-muted-foreground">
                    {server.storage} GB storage
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs">{server.ip}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={server.status} />
                </td>
                <td className="px-4 py-3">{server._count.applications}</td>
                {showActions && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {canWrite(user?.role) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditing(server);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      {canDelete(user?.role) && (
                        <DeleteButton
                          path={`/servers/${server.id}`}
                          title="Delete server"
                          message={`Delete server "${server.name}" and its applications? This cannot be undone.`}
                          onDeleted={afterDelete}
                        />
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Servers</h1>
          <p className="text-sm text-muted-foreground">
            VPS and VM instances with their provider, region and status.
          </p>
        </div>
        {canWrite(user?.role) && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            New server
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Search servers"
          placeholder="Search by name, IP or provider"
          className="sm:max-w-xs"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Filter by status"
          className="h-9 rounded-md border bg-background px-3 text-sm"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="ONLINE">Online</option>
          <option value="OFFLINE">Offline</option>
          <option value="MAINTENANCE">Maintenance</option>
        </select>
      </div>

      {content}

      {data && (
        <Pagination meta={data.meta} onPageChange={setPage} disabled={isFetching} />
      )}

      <ServerFormDialog
        open={formOpen}
        server={editing}
        onClose={() => setFormOpen(false)}
      />
    </div>
  );
}