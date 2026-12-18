'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { ApplicationFormDialog } from '@/components/application-form';
import { DeleteButton } from '@/components/delete-button';
import { Pagination } from '@/components/pagination';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useDebounce } from '@/hooks/use-debounce';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { canDelete, canWrite } from '@/lib/permissions';
import type { Application, Paginated } from '@/lib/types';

const PAGE_SIZE = 10;

export default function ApplicationsPage() {
  const { data: user } = useCurrentUser();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);
  const debouncedSearch = useDebounce(search);

  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ['applications', { page, search: debouncedSearch, status }],
    queryFn: async () => {
      const { data } = await api.get<Paginated<Application>>('/applications', {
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
    content = <EmptyState>No applications match your filters.</EmptyState>;
  } else {
    content = (
      <div
        className={`overflow-x-auto rounded-md border transition-opacity ${
          isFetching ? 'opacity-60' : ''
        }`}
      >
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Version</th>
              <th className="px-4 py-3 font-medium">Server</th>
              <th className="px-4 py-3 font-medium">Environment</th>
              <th className="px-4 py-3 font-medium">Status</th>
              {showActions && (
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.data.map((app) => (
              <tr key={app.id}>
                <td className="px-4 py-3 font-medium">{app.name}</td>
                <td className="px-4 py-3 font-mono text-xs">{app.version}</td>
                <td className="px-4 py-3">
                  <Link
                    href={`/servers/${app.server.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {app.server.name}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    {app.server.project.name}
                  </div>
                </td>
                <td className="px-4 py-3">{app.environment.name}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={app.status} />
                </td>
                {showActions && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {canWrite(user?.role) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditing(app);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      {canDelete(user?.role) && (
                        <DeleteButton
                          path={`/applications/${app.id}`}
                          title="Delete application"
                          message={`Delete application "${app.name}"? This cannot be undone.`}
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
          <h1 className="text-2xl font-bold">Applications</h1>
          <p className="text-sm text-muted-foreground">
            Applications deployed on your servers, per environment.
          </p>
        </div>
        {canWrite(user?.role) && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            New application
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Search applications"
          placeholder="Search by name or version"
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
          <option value="RUNNING">Running</option>
          <option value="STOPPED">Stopped</option>
          <option value="FAILED">Failed</option>
        </select>
      </div>

      {content}

      {data && (
        <Pagination meta={data.meta} onPageChange={setPage} disabled={isFetching} />
      )}

      <ApplicationFormDialog
        open={formOpen}
        application={editing}
        onClose={() => setFormOpen(false)}
      />
    </div>
  );
}