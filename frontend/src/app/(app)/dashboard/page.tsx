'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Distribution } from '@/components/distribution';
import { Panel } from '@/components/panel';
import { SeverityBadge } from '@/components/severity-badge';
import { EmptyState, ErrorState } from '@/components/states';
import { StatTile } from '@/components/stat-tile';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { UsageBar } from '@/components/usage-bar';
import { UsageChart } from '@/components/usage-chart';
import { useCurrentUser } from '@/hooks/use-current-user';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { availabilityColor, SEVERITY_COLORS } from '@/lib/colors';
import { timeAgo } from '@/lib/format';
import type { DashboardSummary, Paginated, Project } from '@/lib/types';

const HOURS = [1, 6, 12, 24];

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-md border bg-muted/40" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-md border bg-muted/40" />
    </div>
  );
}

function DashboardBody({ d, hours }: { d: DashboardSummary; hours: number }) {
  // The server's own clock, so "x min ago" is right even if this PC's clock is off.
  const now = new Date(d.generatedAt).getTime();
  const { projects, servers, applications } = d.counts;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          title="Projects"
          value={String(projects.total)}
          color="var(--g-purple)"
          hint={`${projects.active} active · ${projects.archived} archived`}
        />
        <StatTile
          title="Servers"
          value={String(servers.total)}
          color="var(--g-blue)"
          hint={`${servers.online} online · ${servers.offline} offline`}
        />
        <StatTile
          title="Applications"
          value={String(applications.total)}
          color={applications.failed > 0 ? 'var(--g-orange)' : 'var(--g-green)'}
          hint={`${applications.running} running · ${applications.failed} failed`}
        />
        <StatTile
          title="Open alerts"
          value={String(d.alerts.open)}
          color={d.alerts.open > 0 ? 'var(--g-red)' : 'var(--g-green)'}
          hint={d.alerts.open > 0 ? 'Needs attention' : 'All quiet'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Fleet usage"
          description={`Average CPU and RAM of all servers, last ${hours} h`}
          className="lg:col-span-2"
        >
          {d.history.points.length === 0 ? (
            <EmptyState>
              No sample in this window. Samples are collected for ONLINE servers every
              10 seconds.
            </EmptyState>
          ) : (
            <UsageChart points={d.history.points} minutes={hours * 60} />
          )}
        </Panel>

        <Panel title="Right now" description="Average of the last 5 minutes">
          <div className="flex flex-col gap-5">
            <UsageBar label="CPU" value={d.usage.cpu} />
            <UsageBar label="RAM" value={d.usage.ram} />
            <UsageBar
              label={`Availability (${hours} h)`}
              value={d.availability.average}
              color={availabilityColor(d.availability.average)}
            />
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Servers by status">
          <Distribution
            emptyText="No server yet."
            segments={[
              { label: 'Online', value: servers.online, color: 'var(--g-green)' },
              { label: 'Offline', value: servers.offline, color: 'var(--g-red)' },
              {
                label: 'Maintenance',
                value: servers.maintenance,
                color: 'var(--g-orange)',
              },
            ]}
          />
        </Panel>
        <Panel title="Applications by status">
          <Distribution
            emptyText="No application yet."
            segments={[
              { label: 'Running', value: applications.running, color: 'var(--g-green)' },
              { label: 'Stopped', value: applications.stopped, color: 'var(--g-gray)' },
              { label: 'Failed', value: applications.failed, color: 'var(--g-red)' },
            ]}
          />
        </Panel>
        <Panel title="Open alerts by severity">
          <Distribution
            emptyText="No open alert."
            segments={(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map(
              (severity) => ({
                label: severity,
                value: d.alerts.bySeverity[severity],
                color: SEVERITY_COLORS[severity],
              }),
            )}
          />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Availability"
          description={`Lowest first, last ${hours} h. "No data" means the server sent no sample.`}
        >
          {d.availability.servers.length === 0 ? (
            <EmptyState>No server yet.</EmptyState>
          ) : (
            <ul className="flex flex-col gap-4">
              {d.availability.servers.map((server) => (
                <li key={server.serverId}>
                  <UsageBar
                    label={
                      <span className="flex items-center gap-2">
                        <Link
                          href={`/servers/${server.serverId}`}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {server.name}
                        </Link>
                        <StatusBadge status={server.status} />
                      </span>
                    }
                    value={server.availability}
                    color={availabilityColor(server.availability)}
                  />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Recent alerts"
          description="The 5 latest incidents"
          actions={
            <Link
              href="/alerts"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              View all →
            </Link>
          }
        >
          {d.alerts.recent.length === 0 ? (
            <EmptyState>No alert yet.</EmptyState>
          ) : (
            <ul className="divide-y rounded-md border">
              {d.alerts.recent.map((alert) => (
                <li key={alert.id} className="flex flex-col gap-1 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={alert.severity} />
                    <StatusBadge status={alert.status} />
                    <span className="ml-auto text-xs text-muted-foreground">
                      {timeAgo(alert.createdAt, now)}
                    </span>
                  </div>
                  <p className="text-sm">{alert.message}</p>
                  <Link
                    href={`/servers/${alert.server.id}`}
                    className="text-xs text-muted-foreground hover:text-primary hover:underline"
                  >
                    {alert.server.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: user } = useCurrentUser();
  const [projectId, setProjectId] = useState('');
  const [hours, setHours] = useState('24');

  // Same query key as the project dropdown of the server form: one shared cache.
  const projects = useQuery({
    queryKey: ['projects', 'options'],
    queryFn: async () =>
      (await api.get<Paginated<Project>>('/projects', { params: { limit: 100 } }))
        .data.data,
  });

  const summary = useQuery({
    queryKey: ['dashboard', { projectId, hours }],
    queryFn: async () =>
      (
        await api.get<DashboardSummary>('/dashboard/summary', {
          // An empty string would be rejected by the API: send nothing instead.
          params: { projectId: projectId || undefined, hours },
        })
      ).data,
    // Keep the old numbers on screen while a new filter loads.
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  let body: ReactNode;
  if (summary.isPending) {
    body = <DashboardSkeleton />;
  } else if (summary.error || !summary.data) {
    body = (
      <ErrorState
        message={errorMessage(summary.error)}
        onRetry={() => summary.refetch()}
      />
    );
  } else {
    body = (
      <div
        className={`transition-opacity ${summary.isPlaceholderData ? 'opacity-60' : ''}`}
      >
        <DashboardBody d={summary.data} hours={Number(hours)} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {user ? `Welcome back, ${user.name}.` : 'Loading your profile…'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by project"
            className="h-9 rounded-md border bg-background px-3 text-sm"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="">All projects</option>
            {projects.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Time window"
            className="h-9 rounded-md border bg-background px-3 text-sm"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {h === 1 ? 'Last hour' : `Last ${h} hours`}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="sm"
            disabled={summary.isFetching}
            onClick={() => summary.refetch()}
          >
            {summary.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Auto-refresh every 30 seconds
        {summary.dataUpdatedAt > 0 &&
          ` · updated ${new Date(summary.dataUpdatedAt).toLocaleTimeString()}`}
      </p>

      {body}
    </div>
  );
}