'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { DeleteButton } from '@/components/delete-button';
import { Pagination } from '@/components/pagination';
import { ProjectFormDialog } from '@/components/project-form';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useDebounce } from '@/hooks/use-debounce';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { canDelete, canWrite } from '@/lib/permissions';
import type { Paginated, Project } from '@/lib/types';

const PAGE_SIZE = 10;

export default function ProjectsPage() {
  const { data: user } = useCurrentUser();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const debouncedSearch = useDebounce(search);

  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ['projects', { page, search: debouncedSearch, status }],
    queryFn: async () => {
      const { data } = await api.get<Paginated<Project>>('/projects', {
        params: {
          page,
          limit: PAGE_SIZE,
          // Empty strings would be rejected by the API: send nothing instead.
          search: debouncedSearch || undefined,
          status: status || undefined,
        },
      });
      return data;
    },
    // Keep showing the old page while the next one loads.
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
    content = <EmptyState>No projects match your filters.</EmptyState>;
  } else {
    content = (
      <div
        className={`overflow-x-auto rounded-md border transition-opacity ${
          isFetching ? 'opacity-60' : ''
        }`}
      >
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Servers</th>
              <th className="px-4 py-3 font-medium">Environments</th>
              <th className="px-4 py-3 font-medium">Created</th>
              {showActions && (
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.data.map((project) => (
              <tr key={project.id}>
                <td className="px-4 py-3">
                  <Link
                    href={`/projects/${project.id}`}
                    className="font-medium hover:text-primary hover:underline"
                  >
                    {project.name}
                  </Link>
                  {project.description && (
                    <div className="text-xs text-muted-foreground">
                      {project.description}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={project.status} />
                </td>
                <td className="px-4 py-3">{project._count.servers}</td>
                <td className="px-4 py-3">{project._count.environments}</td>
                <td className="px-4 py-3">
                  {new Date(project.createdAt).toLocaleDateString()}
                </td>
                {showActions && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {canWrite(user?.role) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditing(project);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      {canDelete(user?.role) && (
                        <DeleteButton
                          path={`/projects/${project.id}`}
                          title="Delete project"
                          message={`Delete "${project.name}" and all its servers, environments and applications? This cannot be undone.`}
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
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-sm text-muted-foreground">
            Every project groups its environments and servers.
          </p>
        </div>
        {canWrite(user?.role) && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            New project
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Search projects"
          placeholder="Search by name or description"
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
          <option value="ACTIVE">Active</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {content}

      {data && (
        <Pagination meta={data.meta} onPageChange={setPage} disabled={isFetching} />
      )}

      <ProjectFormDialog
        open={formOpen}
        project={editing}
        onClose={() => setFormOpen(false)}
      />
    </div>
  );
}