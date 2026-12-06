'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useCurrentUser } from '@/hooks/use-current-user';
import { api } from '@/lib/api';
import type { Paginated } from '@/lib/types';

// We only need meta.total, so limit=1 keeps each answer tiny.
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
  });
}

function Stat({
  title,
  query,
}: {
  title: string;
  query: ReturnType<typeof useTotal>;
}) {
  let value = '…';
  if (query.isError) value = '—';
  else if (query.data !== undefined) value = String(query.data);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { data: user } = useCurrentUser();
  const projects = useTotal('projects', '/projects');
  const servers = useTotal('servers', '/servers');
  const online = useTotal('servers-online', '/servers', { status: 'ONLINE' });
  const offline = useTotal('servers-offline', '/servers', {
    status: 'OFFLINE',
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {user ? `Welcome back, ${user.name}.` : 'Loading your profile…'}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat title="Projects" query={projects} />
        <Stat title="Servers" query={servers} />
        <Stat title="Servers online" query={online} />
        <Stat title="Servers offline" query={offline} />
      </div>
    </div>
  );
}