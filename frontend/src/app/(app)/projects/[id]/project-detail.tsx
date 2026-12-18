'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { DeleteButton } from '@/components/delete-button';
import { Panel } from '@/components/panel';
import { ProjectFormDialog } from '@/components/project-form';
import { ServerFormDialog } from '@/components/server-form';
import {
  EmptyState,
  ErrorState,
  FormError,
  TableSkeleton,
} from '@/components/states';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/use-current-user';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { canDelete, canWrite } from '@/lib/permissions';
import { invalidateData } from '@/lib/query';
import type { EnvName, Environment, Paginated, Project, Server } from '@/lib/types';

const ENV_NAMES: EnvName[] = ['DEV', 'STAGING', 'PROD'];

const backLink = (
  <Link
    href="/projects"
    className="text-sm text-muted-foreground hover:text-foreground"
  >
    ← Projects
  </Link>
);

export function ProjectDetail() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { data: user } = useCurrentUser();
  const [editOpen, setEditOpen] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);

  const project = useQuery({
    queryKey: ['project', id],
    queryFn: async () => (await api.get<Project>(`/projects/${id}`)).data,
  });

  const environments = useQuery({
    queryKey: ['environments', { projectId: id }],
    queryFn: async () =>
      (await api.get<Environment[]>('/environments', { params: { projectId: id } }))
        .data,
  });

  const servers = useQuery({
    queryKey: ['servers', { projectId: id, all: true }],
    queryFn: async () =>
      (
        await api.get<Paginated<Server>>('/servers', {
          params: { projectId: id, limit: 100 },
        })
      ).data,
  });

  const addEnvironment = useMutation({
    mutationFn: (name: EnvName) =>
      api.post('/environments', { name, projectId: id }),
    onSuccess: () => invalidateData(queryClient),
  });

  if (project.isPending) return <TableSkeleton rows={3} />;
  if (project.error || !project.data) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <ErrorState
          message={errorMessage(project.error)}
          onRetry={() => project.refetch()}
        />
      </div>
    );
  }

  const p = project.data;
  const missing = ENV_NAMES.filter(
    (name) => !environments.data?.some((env) => env.name === name),
  );

  let envContent;
  if (environments.isPending) {
    envContent = <TableSkeleton rows={2} />;
  } else if (environments.error || !environments.data) {
    envContent = (
      <ErrorState
        message={errorMessage(environments.error)}
        onRetry={() => environments.refetch()}
      />
    );
  } else if (environments.data.length === 0) {
    envContent = <EmptyState>No environment yet.</EmptyState>;
  } else {
    envContent = (
      <ul className="divide-y rounded-md border">
        {environments.data.map((env) => (
          <li key={env.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="rounded-sm bg-muted px-2 py-0.5 text-xs font-semibold">
                {env.name}
              </span>
              <span className="text-sm text-muted-foreground">
                {env._count.applications} application
                {env._count.applications === 1 ? '' : 's'}
              </span>
            </div>
            {canDelete(user?.role) && (
              <DeleteButton
                path={`/environments/${env.id}`}
                title={`Delete ${env.name} environment`}
                message={`Delete the ${env.name} environment and its ${env._count.applications} application(s)? This cannot be undone.`}
              />
            )}
          </li>
        ))}
      </ul>
    );
  }

  let serversContent;
  if (servers.isPending) {
    serversContent = <TableSkeleton rows={2} />;
  } else if (servers.error || !servers.data) {
    serversContent = (
      <ErrorState
        message={errorMessage(servers.error)}
        onRetry={() => servers.refetch()}
      />
    );
  } else if (servers.data.data.length === 0) {
    serversContent = <EmptyState>No server in this project yet.</EmptyState>;
  } else {
    serversContent = (
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Provider / region</th>
              <th className="px-4 py-3 font-medium">IP</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Apps</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {servers.data.data.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-medium">
                  <Link
                    href={`/servers/${s.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {s.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {s.provider}
                  <div className="text-xs text-muted-foreground">{s.region}</div>
                </td>
                <td className="px-4 py-3 font-mono text-xs">{s.ip}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={s.status} />
                </td>
                <td className="px-4 py-3">{s._count.applications}</td>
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
            <h1 className="text-2xl font-bold">{p.name}</h1>
            <StatusBadge status={p.status} />
          </div>
          {p.description && (
            <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
          )}
        </div>
        <div className="flex gap-2">
          {canWrite(user?.role) && (
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              Edit
            </Button>
          )}
          {canDelete(user?.role) && (
            <DeleteButton
              path={`/projects/${p.id}`}
              title="Delete project"
              message={`Delete "${p.name}" and all its servers, environments and applications? This cannot be undone.`}
              onDeleted={() => router.replace('/projects')}
            />
          )}
        </div>
      </div>

      <Panel
        title="Environments"
        description="DEV, STAGING and PROD: one of each per project"
        actions={
          canWrite(user?.role) && missing.length > 0 ? (
            <div className="flex gap-2">
              {missing.map((name) => (
                <Button
                  key={name}
                  variant="outline"
                  size="sm"
                  disabled={addEnvironment.isPending}
                  onClick={() => addEnvironment.mutate(name)}
                >
                  Add {name}
                </Button>
              ))}
            </div>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3">
          {addEnvironment.isError && (
            <FormError message={errorMessage(addEnvironment.error)} />
          )}
          {envContent}
        </div>
      </Panel>

      <Panel
        title="Servers"
        description="Servers hosting this project"
        actions={
          canWrite(user?.role) ? (
            <Button size="sm" onClick={() => setServerOpen(true)}>
              New server
            </Button>
          ) : undefined
        }
      >
        {serversContent}
      </Panel>

      <ProjectFormDialog
        open={editOpen}
        project={p}
        onClose={() => setEditOpen(false)}
      />
      <ServerFormDialog
        open={serverOpen}
        defaultProjectId={p.id}
        onClose={() => setServerOpen(false)}
      />
    </div>
  );
}