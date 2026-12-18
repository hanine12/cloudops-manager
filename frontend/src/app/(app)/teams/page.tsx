'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { DeleteButton } from '@/components/delete-button';
import { Pagination } from '@/components/pagination';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { TeamFormDialog } from '@/components/team-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useDebounce } from '@/hooks/use-debounce';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { canDelete, canWrite } from '@/lib/permissions';
import type { Paginated, Team } from '@/lib/types';

const PAGE_SIZE = 10;

export default function TeamsPage() {
  const { data: user } = useCurrentUser();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Team | null>(null);
  const debouncedSearch = useDebounce(search);

  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ['teams', { page, search: debouncedSearch }],
    queryFn: async () => {
      const { data } = await api.get<Paginated<Team>>('/teams', {
        params: {
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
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
    content = <EmptyState>No teams match your search.</EmptyState>;
  } else {
    content = (
      <div
        className={`overflow-x-auto rounded-md border transition-opacity ${
          isFetching ? 'opacity-60' : ''
        }`}
      >
        <table className="w-full min-w-[480px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Members</th>
              <th className="px-4 py-3 font-medium">Projects</th>
              {showActions && (
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.data.map((team) => (
              <tr key={team.id}>
                <td className="px-4 py-3 font-medium">
                  <Link
                    href={`/teams/${team.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {team.name}
                  </Link>
                </td>
                <td className="px-4 py-3">{team._count.members}</td>
                <td className="px-4 py-3">{team._count.assignments}</td>
                {showActions && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {canWrite(user?.role) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditing(team);
                            setFormOpen(true);
                          }}
                        >
                          Rename
                        </Button>
                      )}
                      {canDelete(user?.role) && (
                        <DeleteButton
                          path={`/teams/${team.id}`}
                          title="Delete team"
                          message={`Delete team "${team.name}"? Its members and project assignments are removed, but the users and projects themselves are kept.`}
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
          <h1 className="text-2xl font-bold">Teams</h1>
          <p className="text-sm text-muted-foreground">
            Groups of people and the projects they work on.
          </p>
        </div>
        {canWrite(user?.role) && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            New team
          </Button>
        )}
      </div>

      <Input
        aria-label="Search teams"
        placeholder="Search by name"
        className="sm:max-w-xs"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />

      {content}

      {data && (
        <Pagination meta={data.meta} onPageChange={setPage} disabled={isFetching} />
      )}

      <TeamFormDialog
        open={formOpen}
        team={editing}
        onClose={() => setFormOpen(false)}
      />
    </div>
  );
}