'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Field } from '@/components/form-controls';
import { Modal } from '@/components/modal';
import { FormError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { invalidateData } from '@/lib/query';
import type { Team } from '@/lib/types';

export function TeamFormDialog({
  open,
  team,
  onClose,
}: {
  open: boolean;
  team?: Team | null; // set = rename, empty = create
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={team ? 'Rename team' : 'New team'}
    >
      <TeamForm team={team ?? null} onClose={onClose} />
    </Modal>
  );
}

function TeamForm({ team, onClose }: { team: Team | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(team?.name ?? '');

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      team ? api.patch(`/teams/${team.id}`, body) : api.post('/teams', body),
    onSuccess: async () => {
      await invalidateData(queryClient);
      onClose();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate({ name: name.trim() });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field id="team-name" label="Name">
        <Input
          id="team-name"
          required
          maxLength={100}
          placeholder="Platform Team"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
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
          {save.isPending ? 'Saving…' : team ? 'Save changes' : 'Create team'}
        </Button>
      </div>
    </form>
  );
}