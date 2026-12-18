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
import type { Paginated, Project, Server, ServerStatus } from '@/lib/types';

export function ServerFormDialog({
  open,
  server,
  defaultProjectId,
  onClose,
}: {
  open: boolean;
  server?: Server | null; // set = edit, empty = create
  defaultProjectId?: number;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={server ? 'Edit server' : 'New server'}
      wide
    >
      <ServerForm
        server={server ?? null}
        defaultProjectId={defaultProjectId}
        onClose={onClose}
      />
    </Modal>
  );
}

function ServerForm({
  server,
  defaultProjectId,
  onClose,
}: {
  server: Server | null;
  defaultProjectId?: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const [name, setName] = useState(server?.name ?? '');
  const [projectId, setProjectId] = useState(
    String(server?.projectId ?? defaultProjectId ?? ''),
  );
  const [provider, setProvider] = useState(server?.provider ?? '');
  const [region, setRegion] = useState(server?.region ?? '');
  const [cpu, setCpu] = useState(String(server?.cpu ?? 2));
  const [ram, setRam] = useState(String(server?.ram ?? 4));
  const [storage, setStorage] = useState(String(server?.storage ?? 50));
  const [ip, setIp] = useState(server?.ip ?? '');
  const [status, setStatus] = useState<ServerStatus>(server?.status ?? 'ONLINE');

  // The API caps a page at 100 projects, enough for this version.
  const projects = useQuery({
    queryKey: ['projects', 'options'],
    queryFn: async () =>
      (await api.get<Paginated<Project>>('/projects', { params: { limit: 100 } }))
        .data.data,
  });

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      server
        ? api.patch(`/servers/${server.id}`, body)
        : api.post('/servers', body),
    onSuccess: async () => {
      await invalidateData(queryClient);
      onClose();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate({
      name: name.trim(),
      projectId: Number(projectId),
      provider: provider.trim(),
      region: region.trim(),
      cpu: Number(cpu),
      ram: Number(ram),
      storage: Number(storage),
      ip: ip.trim(),
      status,
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="srv-name" label="Name">
          <Input
            id="srv-name"
            required
            placeholder="web-01"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field id="srv-project" label="Project">
          <select
            id="srv-project"
            required
            className={selectClass}
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="" disabled>
              {projects.isPending ? 'Loading projects…' : 'Choose a project'}
            </option>
            {projects.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="srv-provider" label="Provider">
          <Input
            id="srv-provider"
            required
            placeholder="Hetzner"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
          />
        </Field>
        <Field id="srv-region" label="Region">
          <Input
            id="srv-region"
            required
            placeholder="eu-central"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="srv-cpu" label="CPU (vCPU)">
          <Input
            id="srv-cpu"
            type="number"
            min={1}
            required
            value={cpu}
            onChange={(e) => setCpu(e.target.value)}
          />
        </Field>
        <Field id="srv-ram" label="RAM (GB)">
          <Input
            id="srv-ram"
            type="number"
            min={1}
            required
            value={ram}
            onChange={(e) => setRam(e.target.value)}
          />
        </Field>
        <Field id="srv-storage" label="Storage (GB)">
          <Input
            id="srv-storage"
            type="number"
            min={1}
            required
            value={storage}
            onChange={(e) => setStorage(e.target.value)}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="srv-ip" label="IP address">
          <Input
            id="srv-ip"
            required
            placeholder="203.0.113.10"
            value={ip}
            onChange={(e) => setIp(e.target.value)}
          />
        </Field>
        <Field id="srv-status" label="Status">
          <select
            id="srv-status"
            className={selectClass}
            value={status}
            onChange={(e) => setStatus(e.target.value as ServerStatus)}
          >
            <option value="ONLINE">Online</option>
            <option value="OFFLINE">Offline</option>
            <option value="MAINTENANCE">Maintenance</option>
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
          {save.isPending ? 'Saving…' : server ? 'Save changes' : 'Create server'}
        </Button>
      </div>
    </form>
  );
}