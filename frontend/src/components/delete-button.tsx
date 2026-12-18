'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal } from '@/components/modal';
import { FormError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { invalidateData } from '@/lib/query';

// A destructive button that opens its own confirmation dialog, calls
// DELETE <path>, then refreshes the cached data.
export function DeleteButton({
  path,
  title,
  message,
  label = 'Delete',
  onDeleted,
}: {
  path: string;
  title: string;
  message: string;
  label?: string; // "Delete" by default, "Remove" or "Unassign" elsewhere
  onDeleted?: () => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const remove = useMutation({
    mutationFn: () => api.delete(path),
    onSuccess: async () => {
      setOpen(false);
      onDeleted?.(); // e.g. leave the detail page before it refetches a 404
      await invalidateData(queryClient);
    },
  });

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => {
          remove.reset();
          setOpen(true);
        }}
      >
        {label}
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        <p className="text-sm text-muted-foreground">{message}</p>
        {remove.isError && <FormError message={errorMessage(remove.error)} />}
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={remove.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            {remove.isPending ? 'Working…' : label}
          </Button>
        </div>
      </Modal>
    </>
  );
}