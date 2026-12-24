'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { AlertRuleFormDialog } from '@/components/alert-rule-form';
import { AlertsTabs } from '@/components/alerts-tabs';
import { DeleteButton } from '@/components/delete-button';
import { Pagination } from '@/components/pagination';
import { SeverityBadge } from '@/components/severity-badge';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useDebounce } from '@/hooks/use-debounce';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { canDelete, canWrite } from '@/lib/permissions';
import type { AlertRule, Paginated } from '@/lib/types';

const PAGE_SIZE = 10;
const selectClass = 'h-9 rounded-md border bg-background px-3 text-sm';

export default function AlertRulesPage() {
  const { data: user } = useCurrentUser();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [metric, setMetric] = useState('');
  const [severity, setSeverity] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AlertRule | null>(null);
  const debouncedSearch = useDebounce(search);

  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ['alert-rules', { page, search: debouncedSearch, metric, severity }],
    queryFn: async () => {
      const { data } = await api.get<Paginated<AlertRule>>('/alerts/rules', {
        params: {
          page,
          limit: PAGE_SIZE,
          // "search" matches the server name.
          search: debouncedSearch || undefined,
          metric: metric || undefined,
          severity: severity || undefined,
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
    content = <EmptyState>No alert rule matches your filters.</EmptyState>;
  } else {
    content = (
      <div
        className={`overflow-x-auto rounded-md border transition-opacity ${
          isFetching ? 'opacity-60' : ''
        }`}
      >
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Server</th>
              <th className="px-4 py-3 font-medium">Condition</th>
              <th className="px-4 py-3 font-medium">Severity</th>
              <th className="px-4 py-3 font-medium">Incidents</th>
              {showActions && (
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.data.map((rule) => {
              const count = rule._count.alerts;
              return (
                <tr key={rule.id}>
                  <td className="px-4 py-3 font-medium">
                    <Link
                      href={`/servers/${rule.server.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {rule.server.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{rule.metric}</span> above{' '}
                    <span className="tabular-nums">{rule.threshold}%</span>
                  </td>
                  <td className="px-4 py-3">
                    <SeverityBadge severity={rule.severity} />
                  </td>
                  <td className="px-4 py-3 tabular-nums">{count}</td>
                  {showActions && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {canWrite(user?.role) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditing(rule);
                              setFormOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                        )}
                        {canDelete(user?.role) && (
                          <DeleteButton
                            path={`/alerts/rules/${rule.id}`}
                            title="Delete alert rule"
                            message={`Delete the ${rule.metric} rule of "${rule.server.name}"? Its ${count} incident${count === 1 ? '' : 's'} will be deleted with it. This cannot be undone.`}
                            onDeleted={afterDelete}
                          />
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Alerts</h1>
          <p className="text-sm text-muted-foreground">
            Thresholds that open an incident when a server uses more CPU or RAM than allowed.
          </p>
        </div>
        {canWrite(user?.role) && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            New rule
          </Button>
        )}
      </div>

      <AlertsTabs />

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Search rules by server"
          placeholder="Search by server name"
          className="sm:max-w-xs"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Filter by metric"
          className={selectClass}
          value={metric}
          onChange={(e) => {
            setMetric(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All metrics</option>
          <option value="CPU">CPU</option>
          <option value="RAM">RAM</option>
        </select>
        <select
          aria-label="Filter by severity"
          className={selectClass}
          value={severity}
          onChange={(e) => {
            setSeverity(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      {content}

      {data && (
        <Pagination meta={data.meta} onPageChange={setPage} disabled={isFetching} />
      )}

      <AlertRuleFormDialog
        open={formOpen}
        rule={editing}
        onClose={() => setFormOpen(false)}
      />
    </div>
  );
}