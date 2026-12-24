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
import type { AlertRule, MetricType, Paginated, Server, Severity } from '@/lib/types';

export function AlertRuleFormDialog({
  open,
  rule,
  onClose,
}: {
  open: boolean;
  rule?: AlertRule | null; // set = edit, empty = create
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={rule ? 'Edit alert rule' : 'New alert rule'}
      description="An incident opens when the usage goes above the threshold."
    >
      <AlertRuleForm rule={rule ?? null} onClose={onClose} />
    </Modal>
  );
}

function AlertRuleForm({
  rule,
  onClose,
}: {
  rule: AlertRule | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const [serverId, setServerId] = useState(String(rule?.serverId ?? ''));
  const [metric, setMetric] = useState<MetricType>(rule?.metric ?? 'CPU');
  const [threshold, setThreshold] = useState(String(rule?.threshold ?? 90));
  const [severity, setSeverity] = useState<Severity>(rule?.severity ?? 'HIGH');

  // Same query key as the server dropdown of the application form: one shared cache.
  const servers = useQuery({
    queryKey: ['servers', 'options'],
    enabled: !rule,
    queryFn: async () =>
      (await api.get<Paginated<Server>>('/servers', { params: { limit: 100 } }))
        .data.data,
  });

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      rule
        ? api.patch(`/alerts/rules/${rule.id}`, body)
        : api.post('/alerts/rules', body),
    onSuccess: async () => {
      await invalidateData(queryClient);
      onClose();
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body = { metric, threshold: Number(threshold), severity };
    // A rule cannot move to another server, so the server is only sent on create.
    save.mutate(rule ? body : { ...body, serverId: Number(serverId) });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {rule ? (
        <Field
          id="rule-server"
          label="Server"
          hint="A rule cannot move to another server. Create a new rule instead."
        >
          <Input id="rule-server" value={rule.server.name} disabled readOnly />
        </Field>
      ) : (
        <Field
          id="rule-server"
          label="Server"
          hint="Only ONLINE servers send samples, so a rule on another server never triggers."
        >
          <select
            id="rule-server"
            required
            className={selectClass}
            value={serverId}
            onChange={(e) => setServerId(e.target.value)}
          >
            <option value="" disabled>
              {servers.isPending ? 'Loading servers…' : 'Choose a server'}
            </option>
            {servers.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.status}
              </option>
            ))}
          </select>
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="rule-metric" label="Metric">
          <select
            id="rule-metric"
            className={selectClass}
            value={metric}
            onChange={(e) => setMetric(e.target.value as MetricType)}
          >
            <option value="CPU">CPU</option>
            <option value="RAM">RAM</option>
          </select>
        </Field>
        <Field id="rule-threshold" label="Threshold (%)" hint="Strictly above: equal does not count.">
          <Input
            id="rule-threshold"
            type="number"
            min={0}
            max={100}
            step="any"
            required
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
          />
        </Field>
      </div>

      <Field
        id="rule-severity"
        label="Severity"
        hint="While an incident of this rule is open, no second one is created."
      >
        <select
          id="rule-severity"
          className={selectClass}
          value={severity}
          onChange={(e) => setSeverity(e.target.value as Severity)}
        >
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="CRITICAL">Critical</option>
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
          {save.isPending ? 'Saving…' : rule ? 'Save changes' : 'Create rule'}
        </Button>
      </div>
    </form>
  );
}