'use client';

import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { Panel } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/use-current-user';
import { api } from '@/lib/api';
import { tint } from '@/lib/tint';
import type { Paginated } from '@/lib/types';

// Only meta.total is needed, so limit=1 keeps every answer tiny.
function useTotal(
  key: string,
  path: string,
  filters: Record<string, string> = {},
) {
  return useQuery({
    queryKey: ['count', key],
    queryFn: async () => {
      const { data } = await api.get<Paginated<unknown>>(path, {
        params: { limit: 1, ...filters },
      });
      return data.meta.total;
    },
    refetchInterval: 30_000, // auto-refresh, like a Grafana dashboard
  });
}

type Total = ReturnType<typeof useTotal>;

function display(query: Total): string {
  if (query.isError) return '—';
  if (query.data === undefined) return '…';
  return String(query.data);
}

function percent(part?: number, whole?: number): number {
  if (part === undefined || !whole) return 0;
  return Math.round((part / whole) * 100);
}

const isLoading = (queries: Total[]) =>
  queries.some((q) => q.data === undefined && !q.isError);
const hasFailed = (queries: Total[]) => queries.some((q) => q.isError);

function StatPanel({
  title,
  query,
  color,
  hint,
}: {
  title: string;
  query: Total;
  color: string;
  hint: string;
}) {
  return (
    <section
      className="relative overflow-hidden rounded-md border bg-card p-4"
      style={{
        backgroundImage: `linear-gradient(180deg, transparent 40%, ${tint(color, 7)})`,
      }}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <p className="mt-2 text-4xl font-semibold tabular-nums" style={{ color }}>
        {display(query)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-0.5"
        style={{ backgroundColor: color }}
      />
    </section>
  );
}

interface Segment {
  label: string;
  value: number;
  color: string;
}

// Stacked bar with a legend (a "bar gauge" panel).
function Distribution({
  segments,
  loading,
  failed,
}: {
  segments: Segment[];
  loading: boolean;
  failed: boolean;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  if (failed) {
    return <p className="text-sm text-muted-foreground">Could not load this panel.</p>;
  }
  if (loading) {
    return <div className="h-3 animate-pulse rounded-full bg-muted" />;
  }
  if (total === 0) {
    return <p className="text-sm text-muted-foreground">No data yet.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        className="flex h-3 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={segments.map((s) => `${s.label}: ${s.value}`).join(', ')}
      >
        {segments
          .filter((s) => s.value > 0)
          .map((s) => (
            <div
              key={s.label}
              style={{
                width: `${(s.value / total) * 100}%`,
                backgroundColor: s.color,
              }}
            />
          ))}
      </div>
      <ul className="grid gap-2 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
            <span className="tabular-nums text-muted-foreground">
              <span className="text-foreground">{s.value}</span> ·{' '}
              {percent(s.value, total)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const refreshing = useIsFetching({ queryKey: ['count'] }) > 0;
  const { data: user } = useCurrentUser();

  const projects = useTotal('projects', '/projects');
  const activeProjects = useTotal('projects-active', '/projects', {
    status: 'ACTIVE',
  });
  const archivedProjects = useTotal('projects-archived', '/projects', {
    status: 'ARCHIVED',
  });
  const servers = useTotal('servers', '/servers');
  const online = useTotal('servers-online', '/servers', { status: 'ONLINE' });
  const offline = useTotal('servers-offline', '/servers', { status: 'OFFLINE' });
  const maintenance = useTotal('servers-maintenance', '/servers', {
    status: 'MAINTENANCE',
  });

  const serverQueries = [online, offline, maintenance];
  const projectQueries = [activeProjects, archivedProjects];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {user ? `Welcome back, ${user.name}.` : 'Loading your profile…'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Auto-refresh: 30s
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => queryClient.invalidateQueries({ queryKey: ['count'] })}
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatPanel
          title="Projects"
          query={projects}
          color="var(--g-purple)"
          hint={`${activeProjects.data ?? 0} active`}
        />
        <StatPanel
          title="Servers"
          query={servers}
          color="var(--g-blue)"
          hint="Across all projects"
        />
        <StatPanel
          title="Servers online"
          query={online}
          color="var(--g-green)"
          hint={`${percent(online.data, servers.data)}% of all servers`}
        />
        <StatPanel
          title="Servers offline"
          query={offline}
          color="var(--g-red)"
          hint={`${percent(offline.data, servers.data)}% of all servers`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Servers by status" description="State of every server">
          <Distribution
            loading={isLoading(serverQueries)}
            failed={hasFailed(serverQueries)}
            segments={[
              { label: 'Online', value: online.data ?? 0, color: 'var(--g-green)' },
              { label: 'Offline', value: offline.data ?? 0, color: 'var(--g-red)' },
              {
                label: 'Maintenance',
                value: maintenance.data ?? 0,
                color: 'var(--g-orange)',
              },
            ]}
          />
        </Panel>

        <Panel title="Projects by status" description="Active and archived projects">
          <Distribution
            loading={isLoading(projectQueries)}
            failed={hasFailed(projectQueries)}
            segments={[
              {
                label: 'Active',
                value: activeProjects.data ?? 0,
                color: 'var(--g-green)',
              },
              {
                label: 'Archived',
                value: archivedProjects.data ?? 0,
                color: 'var(--g-gray)',
              },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}