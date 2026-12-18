'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { DeleteButton } from '@/components/delete-button';
import { Field, selectClass } from '@/components/form-controls';
import { Panel } from '@/components/panel';
import {
  EmptyState,
  ErrorState,
  FormError,
  TableSkeleton,
} from '@/components/states';
import { StatusBadge } from '@/components/status-badge';
import { TeamFormDialog } from '@/components/team-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/hooks/use-current-user';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { canDelete, canWrite } from '@/lib/permissions';
import { invalidateData } from '@/lib/query';
import type { Paginated, Project, Team, TeamMember } from '@/lib/types';

type UserOption = TeamMember['user'];

const backLink = (
  <Link
    href="/teams"
    className="text-sm text-muted-foreground hover:text-foreground"
  >
    ← Teams
  </Link>
);

export function TeamDetail() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { data: user } = useCurrentUser();

  // GET /users is Admin-only on the API, so only an Admin can pick a user.
  const isAdmin = user?.role === 'ADMIN';

  const [editOpen, setEditOpen] = useState(false);
  const [memberUserId, setMemberUserId] = useState('');
  const [roleInTeam, setRoleInTeam] = useState('');
  const [projectId, setProjectId] = useState('');

  const team = useQuery({
    queryKey: ['team', id],
    queryFn: async () => (await api.get<Team>(`/teams/${id}`)).data,
  });

  const users = useQuery({
    queryKey: ['users', 'options'],
    enabled: isAdmin,
    queryFn: async () => (await api.get<UserOption[]>('/users')).data,
  });

  const projects = useQuery({
    queryKey: ['projects', 'options'],
    enabled: canWrite(user?.role),
    queryFn: async () =>
      (await api.get<Paginated<Project>>('/projects', { params: { limit: 100 } }))
        .data.data,
  });

  const addMember = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post(`/teams/${id}/members`, body),
    onSuccess: async () => {
      setMemberUserId('');
      setRoleInTeam('');
      await invalidateData(queryClient);
    },
  });

  const assign = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post(`/teams/${id}/projects`, body),
    onSuccess: async () => {
      setProjectId('');
      await invalidateData(queryClient);
    },
  });

  if (team.isPending) return <TableSkeleton rows={3} />;
  if (team.error || !team.data) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <ErrorState
          message={errorMessage(team.error)}
          onRetry={() => team.refetch()}
        />
      </div>
    );
  }

  const t = team.data;
  const members = t.members ?? [];
  const assignments = t.assignments ?? [];

  // Offer only users not in the team yet, and projects not assigned yet.
  const availableUsers =
    users.data?.filter((u) => !members.some((m) => m.userId === u.id)) ?? [];
  const availableProjects =
    projects.data?.filter((p) => !assignments.some((a) => a.projectId === p.id)) ??
    [];

  function onAddMember(event: FormEvent) {
    event.preventDefault();
    addMember.mutate({
      userId: Number(memberUserId),
      roleInTeam: roleInTeam.trim() || undefined,
    });
  }

  function onAssign(event: FormEvent) {
    event.preventDefault();
    assign.mutate({ projectId: Number(projectId) });
  }

  return (
    <div className="flex flex-col gap-4">
      {backLink}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.name}</h1>
          <p className="text-sm text-muted-foreground">
            {members.length} member{members.length === 1 ? '' : 's'} ·{' '}
            {assignments.length} project{assignments.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex gap-2">
          {canWrite(user?.role) && (
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              Rename
            </Button>
          )}
          {canDelete(user?.role) && (
            <DeleteButton
              path={`/teams/${t.id}`}
              title="Delete team"
              message={`Delete team "${t.name}"? Its members and project assignments are removed, but the users and projects themselves are kept.`}
              onDeleted={() => router.replace('/teams')}
            />
          )}
        </div>
      </div>

      <Panel title="Members" description="People who belong to this team">
        <div className="flex flex-col gap-4">
          {members.length === 0 ? (
            <EmptyState>No member yet.</EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[480px] text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Role in team</th>
                    <th className="px-4 py-3 font-medium">Account role</th>
                    {canWrite(user?.role) && (
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium">{m.user.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {m.user.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">{m.roleInTeam}</td>
                      <td className="px-4 py-3">{m.user.role}</td>
                      {canWrite(user?.role) && (
                        <td className="px-4 py-3">
                          <div className="flex justify-end">
                            <DeleteButton
                              path={`/teams/${t.id}/members/${m.userId}`}
                              label="Remove"
                              title="Remove member"
                              message={`Remove ${m.user.name} from "${t.name}"? Their account is kept.`}
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {isAdmin ? (
            <form
              onSubmit={onAddMember}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="sm:w-64">
                <Field id="member-user" label="Add a member">
                  <select
                    id="member-user"
                    required
                    className={selectClass}
                    value={memberUserId}
                    onChange={(e) => setMemberUserId(e.target.value)}
                  >
                    <option value="" disabled>
                      {users.isPending ? 'Loading users…' : 'Choose a user'}
                    </option>
                    {availableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="sm:w-48">
                <Field id="member-role" label="Role in team" hint="Optional">
                  <Input
                    id="member-role"
                    maxLength={50}
                    placeholder="member"
                    value={roleInTeam}
                    onChange={(e) => setRoleInTeam(e.target.value)}
                  />
                </Field>
              </div>
              <Button type="submit" disabled={addMember.isPending}>
                {addMember.isPending ? 'Adding…' : 'Add'}
              </Button>
            </form>
          ) : (
            canWrite(user?.role) && (
              <p className="text-xs text-muted-foreground">
                Only an Admin can pick users to add, because the user list is
                restricted to Admins.
              </p>
            )
          )}
          {addMember.isError && <FormError message={errorMessage(addMember.error)} />}
        </div>
      </Panel>

      <Panel title="Projects" description="Projects this team is assigned to">
        <div className="flex flex-col gap-4">
          {assignments.length === 0 ? (
            <EmptyState>No project assigned yet.</EmptyState>
          ) : (
            <ul className="divide-y rounded-md border">
              {assignments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/projects/${a.project.id}`}
                      className="text-sm font-medium hover:text-primary hover:underline"
                    >
                      {a.project.name}
                    </Link>
                    <StatusBadge status={a.project.status} />
                  </div>
                  {canWrite(user?.role) && (
                    <DeleteButton
                      path={`/teams/${t.id}/projects/${a.projectId}`}
                      label="Unassign"
                      title="Unassign project"
                      message={`Unassign "${a.project.name}" from "${t.name}"? The project itself is kept.`}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}

          {canWrite(user?.role) && (
            <form
              onSubmit={onAssign}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="sm:w-64">
                <Field id="assign-project" label="Assign a project">
                  <select
                    id="assign-project"
                    required
                    className={selectClass}
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                  >
                    <option value="" disabled>
                      {projects.isPending ? 'Loading projects…' : 'Choose a project'}
                    </option>
                    {availableProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Button type="submit" disabled={assign.isPending}>
                {assign.isPending ? 'Assigning…' : 'Assign'}
              </Button>
            </form>
          )}
          {assign.isError && <FormError message={errorMessage(assign.error)} />}
        </div>
      </Panel>

      <TeamFormDialog open={editOpen} team={t} onClose={() => setEditOpen(false)} />
    </div>
  );
}