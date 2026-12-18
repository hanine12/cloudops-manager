'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Field, selectClass } from '@/components/form-controls';
import { Modal } from '@/components/modal';
import { FormError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { invalidateData } from '@/lib/query';
import type {
  AppStatus,
  Application,
  Environment,
  Paginated,
  Server,
} from '@/lib/types';

export function ApplicationFormDialog({
  open,
  application,
  onClose,
}: {
  open: boolean;
  application?: Application | null; // set = edit, empty = create
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={application ? 'Edit application' : 'New application'}
      wide
    >
      <ApplicationForm application={application ?? null} onClose={onClose} />
    </Modal>
  );
}

function ApplicationForm({
  application,
  onClose,
}: {
  application: Application | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const [name, setName] = useState(application?.name ?? '');
  const [version, setVersion] = useState(application?.version ?? '');
  const [status, setStatus] = useState<AppStatus>(application?.status ?? 'RUNNING');
  const [serverId, setServerId] = useState(String(application?.serverId ?? ''));
  const [environmentId, setEnvironmentId] = useState(
    String(application?.environmentId ?? ''),
  );

  const servers = useQuery({
    queryKey: ['servers', 'options'],
    queryFn: async () =>
      (await api.get<Paginated<Server>>('/servers', { params: { limit: 100 } }))
        .data.data,
  });
  const environments = useQuery({
    queryKey: ['environments', 'options'],
    queryFn: async () => (await api.get<Environment[]>('/environments')).data,
  });

  // Business rule: the environment must belong to the server's project,
  // so only those environments are offered.
  const projectId = servers.data?.find((s) => String(s.id) === serverId)?.projectId;
  const envOptions =
    projectId === undefined
      ? []
      : (environments.data?.filter((e) => e.projectId === projectId) ?? []);

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      application
        ? api.patch(`/applications/${application.id}`, body)
        : api.post('/applications', body),
    onSuccess: async () => {
      await invalidateData(queryClient);
      onClose();
    },
  });

  function onServerChange(value: string) {
    setServerId(value);
    setEnvironmentId(''); // the previous environment may belong to another project
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate({
      name: name.trim(),
      version: version.trim(),
      status,
      serverId: Number(serverId),
      environmentId: Number(environmentId),
    });
  }

  const noEnvironment =
    serverId !== '' && environments.isSuccess && envOptions.length === 0;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="app-name" label="Name">
          <Input
            id="app-name"
            required
            placeholder="billing-api"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field id="app-version" label="Version">
          <Input
            id="app-version"
            required
            placeholder="1.4.2"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
          />
        </Field>
      </div>

      <Field id="app-server" label="Server">
        <select
          id="app-server"
          required
          className={selectClass}
          value={serverId}
          onChange={(e) => onServerChange(e.target.value)}
        >
          <option value="" disabled>
            {servers.isPending ? 'Loading servers…' : 'Choose a server'}
          </option>
          {servers.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.project.name})
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="app-environment"
          label="Environment"
          hint={
            noEnvironment
              ? "This server's project has no environment yet. Add one on the project page first."
              : serverId === ''
                ? 'Choose a server first.'
                : undefined
          }
        >
          <select
            id="app-environment"
            required
            disabled={serverId === ''}
            className={selectClass}
            value={environmentId}
            onChange={(e) => setEnvironmentId(e.target.value)}
          >
            <option value="" disabled>
              Choose an environment
            </option>
            {envOptions.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="app-status" label="Status">
          <select
            id="app-status"
            className={selectClass}
            value={status}
            onChange={(e) => setStatus(e.target.value as AppStatus)}
          >
            <option value="RUNNING">Running</option>
            <option value="STOPPED">Stopped</option>
            <option value="FAILED">Failed</option>
          </select>
        </Field>
      </div>

      {save.isError && <FormError message={errorMessage(save.error)} />}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={save.isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending
            ? 'Saving…'
            : application
              ? 'Save changes'
              : 'Create application'}
        </Button>
      </div>
    </form>
  );
}