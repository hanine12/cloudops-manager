'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { DeleteButton } from '@/components/delete-button';
import { Panel } from '@/components/panel';
import { ServerFormDialog } from '@/components/server-form';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { StatTile } from '@/components/stat-tile';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { UsageChart } from '@/components/usage-chart';
import { useCurrentUser } from '@/hooks/use-current-user';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { availabilityColor, levelColor } from '@/lib/colors';
import { formatDateTime, timeAgo } from '@/lib/format';
import { canDelete, canWrite } from '@/lib/permissions';
import type {
  Application,
  MetricsResponse,
  Paginated,
  Server,
  UptimeResponse,
} from '@/lib/types';

const WINDOWS = [
  { minutes: 15, label: 'Last 15 minutes' },
  { minutes: 60, label: 'Last hour' },
  { minutes: 360, label: 'Last 6 hours' },
  { minutes: 1440, label: 'Last 24 hours' },
];

const backLink = (
  <Link
    href="/servers"
    className="text-sm text-muted-foreground hover:text-foreground"
  >
    ← Servers
  </Link>
);

export function ServerDetail() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { data: user } = useCurrentUser();
  const [editOpen, setEditOpen] = useState(false);
  const [minutes, setMinutes] = useState(15);

  const server = useQuery({
    queryKey: ['server', id],
    queryFn: async () => (await api.get<Server>(`/servers/${id}`)).data,
  });

  const apps = useQuery({
    queryKey: ['applications', { serverId: id, all: true }],
    queryFn: async () =>
      (
        await api.get<Paginated<Application>>('/applications', {
          params: { serverId: id, limit: 100 },
        })
      ).data,
  });

  // The chart refreshes every 10 seconds, like the simulator produces samples.
  // TanStack Query pauses the refresh while the browser tab is hidden.
  const metrics = useQuery({
    queryKey: ['metrics', id, minutes],
    enabled: server.isSuccess,
    queryFn: async () =>
      (
        await api.get<MetricsResponse>(`/monitoring/servers/${id}/metrics`, {
          params: { minutes },
        })
      ).data,
    refetchInterval: 10_000,
    placeholderData: keepPreviousData,
  });

  const uptime = useQuery({
    queryKey: ['uptime', id],
    enabled: server.isSuccess,
    queryFn: async () =>
      (
        await api.get<UptimeResponse>(`/monitoring/servers/${id}/uptime`, {
          params: { hours: 24 },
        })
      ).data,
    refetchInterval: 60_000,
  });

  if (server.isPending) return <TableSkeleton rows={3} />;
  if (server.error || !server.data) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <ErrorState
          message={errorMessage(server.error)}
          onRetry={() => server.refetch()}
        />
      </div>
    );
  }

  const s = server.data;
  const specs: [string, string][] = [
    ['Provider', s.provider],
    ['Region', s.region],
    ['IP address', s.ip],
    ['CPU', `${s.cpu} vCPU`],
    ['RAM', `${s.ram} GB`],
    ['Storage', `${s.storage} GB`],
    ['Created', new Date(s.createdAt).toLocaleDateString()],
  ];

  // ---------- live usage ----------
  const latest = metrics.data?.latest ?? null;
  const availability = uptime.data?.availability ?? null;

  let chartContent: ReactNode;
  if (metrics.isPending) {
    chartContent = (
      <div
        className="h-64 animate-pulse rounded-md bg-muted/40"
        aria-busy="true"
        aria-label="Loading"
      />
    );
  } else if (metrics.error || !metrics.data) {
    chartContent = (
      <ErrorState
        message={errorMessage(metrics.error)}
        onRetry={() => metrics.refetch()}
      />
    );
  } else if (metrics.data.points.length === 0) {
    chartContent = (
      <EmptyState>
        {s.status === 'ONLINE'
          ? 'No sample yet: the first one arrives within 10 seconds.'
          : `This server is ${s.status}: samples are only collected while it is online.`}
      </EmptyState>
    );
  } else {
    chartContent = (
      <>
        <UsageChart points={metrics.data.points} minutes={minutes} />
        {s.status !== 'ONLINE' && (
          <p className="mt-2 text-xs text-muted-foreground">
            This server is {s.status}: no new samples are collected.
          </p>
        )}
      </>
    );
  }

  let appsContent;
  if (apps.isPending) {
    appsContent = <TableSkeleton rows={2} />;
  } else if (apps.error || !apps.data) {
    appsContent = (
      <ErrorState message={errorMessage(apps.error)} onRetry={() => apps.refetch()} />
    );
  } else if (apps.data.data.length === 0) {
    appsContent = <EmptyState>No application runs on this server yet.</EmptyState>;
  } else {
    appsContent = (
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[480px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Version</th>
              <th className="px-4 py-3 font-medium">Environment</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {apps.data.data.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-medium">{a.name}</td>
                <td className="px-4 py-3 font-mono text-xs">{a.version}</td>
                <td className="px-4 py-3">{a.environment.name}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={a.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {backLink}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{s.name}</h1>
            <StatusBadge status={s.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            Project:{' '}
            <Link
              href={`/projects/${s.project.id}`}
              className="underline underline-offset-4 hover:text-primary"
            >
              {s.project.name}
            </Link>
          </p>
        </div>
        <div className="flex gap-2">
          {canWrite(user?.role) && (
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              Edit
            </Button>
          )}
          {canDelete(user?.role) && (
            <DeleteButton
              path={`/servers/${s.id}`}
              title="Delete server"
              message={`Delete server "${s.name}" and its applications, samples and alert rules? This cannot be undone.`}
              onDeleted={() => router.replace('/servers')}
            />
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          title="CPU now"
          value={latest ? `${latest.cpu}%` : '—'}
          color={levelColor(latest?.cpu ?? null)}
          hint="Latest sample"
        />
        <StatTile
          title="RAM now"
          value={latest ? `${latest.ram}%` : '—'}
          color={levelColor(latest?.ram ?? null)}
          hint="Latest sample"
        />
        <StatTile
          title="Availability (24 h)"
          value={availability === null ? 'No data' : `${availability}%`}
          color={availabilityColor(availability)}
          hint={
            uptime.data && uptime.data.totalMinutes > 0
              ? `${uptime.data.upMinutes} of ${uptime.data.totalMinutes} minutes with data`
              : 'Measured from the first sample'
          }
        />
        <StatTile
          title="Last sample"
          value={latest ? timeAgo(latest.timestamp, metrics.dataUpdatedAt) : 'Never'}
          color={latest ? 'var(--g-blue)' : 'var(--g-gray)'}
          hint={latest ? formatDateTime(latest.timestamp) : 'No sample recorded yet'}
        />
      </div>

      <Panel
        title="Live usage"
        description="CPU and RAM in percent, refreshed every 10 seconds"
        actions={
          <div className="flex items-center gap-3">
            {metrics.dataUpdatedAt > 0 && (
              <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
                <span
                  aria-hidden="true"
                  className="size-2 animate-pulse rounded-full"
                  style={{ backgroundColor: 'var(--g-green)' }}
                />
                Live · updated {new Date(metrics.dataUpdatedAt).toLocaleTimeString()}
              </span>
            )}
            <select
              aria-label="Time window"
              className="h-8 rounded-md border bg-background px-2 text-xs"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            >
              {WINDOWS.map((w) => (
                <option key={w.minutes} value={w.minutes}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {chartContent}
      </Panel>

      <Panel title="Specifications">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {specs.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {label}
              </dt>
              <dd className="mt-0.5 text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel title="Applications" description="Applications running on this server">
        {appsContent}
      </Panel>

      <ServerFormDialog
        open={editOpen}
        server={s}
        onClose={() => setEditOpen(false)}
      />
    </div>
  );
}