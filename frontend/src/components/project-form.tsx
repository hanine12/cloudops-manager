'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Field, selectClass, textareaClass } from '@/components/form-controls';
import { Modal } from '@/components/modal';
import { FormError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { invalidateData } from '@/lib/query';
import type { Project, ProjectStatus } from '@/lib/types';

export function ProjectFormDialog({
  open,
  project,
  onClose,
}: {
  open: boolean;
  project?: Project | null; // set = edit, empty = create
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? 'Edit project' : 'New project'}
    >
      <ProjectForm project={project ?? null} onClose={onClose} />
    </Modal>
  );
}

function ProjectForm({
  project,
  onClose,
}: {
  project: Project | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'ACTIVE');

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      project
        ? api.patch(`/projects/${project.id}`, body)
        : api.post('/projects', body),
    onSuccess: async () => {
      await invalidateData(queryClient);
      onClose();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate({
      name: name.trim(),
      description: description.trim(),
      status,
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field id="prj-name" label="Name">
        <Input
          id="prj-name"
          required
          placeholder="E-commerce Platform"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field id="prj-description" label="Description" hint="Optional">
        <textarea
          id="prj-description"
          className={textareaClass}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field id="prj-status" label="Status">
        <select
          id="prj-status"
          className={selectClass}
          value={status}
          onChange={(e) => setStatus(e.target.value as ProjectStatus)}
        >
          <option value="ACTIVE">Active</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </Field>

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
          {save.isPending ? 'Saving…' : project ? 'Save changes' : 'Create project'}
        </Button>
      </div>
    </form>
  );
}