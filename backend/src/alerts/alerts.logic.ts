import type { MetricType, Severity } from '@prisma/client';

// Pure alert logic (no database): easy to unit test.

export interface RuleLite {
  id: number;
  serverId: number;
  metric: MetricType;
  threshold: number;
  severity: Severity;
  serverName: string;
}

export interface SampleLite {
  serverId: number;
  cpu: number;
  ram: number;
}

export interface NewAlert {
  ruleId: number;
  serverId: number;
  severity: Severity;
  message: string;
}

export const valueFor = (metric: MetricType, sample: SampleLite) =>
  metric === 'CPU' ? sample.cpu : sample.ram;

// Strictly above: a value exactly at the threshold is not a breach.
export const isBreached = (value: number, threshold: number) =>
  value > threshold;

export const buildMessage = (
  metric: MetricType,
  value: number,
  threshold: number,
  serverName: string,
) => `${metric} at ${value}% exceeds the ${threshold}% threshold on ${serverName}`;

// Which new incidents does one sample cause?
// - only the rules of the sample's server count
// - a rule that already has an OPEN incident is skipped (no duplicates)
export function breachedAlerts(
  rules: RuleLite[],
  sample: SampleLite,
  openRuleIds: ReadonlySet<number>,
): NewAlert[] {
  return rules
    .filter((rule) => rule.serverId === sample.serverId)
    .filter((rule) => !openRuleIds.has(rule.id))
    .filter((rule) => isBreached(valueFor(rule.metric, sample), rule.threshold))
    .map((rule) => ({
      ruleId: rule.id,
      serverId: rule.serverId,
      severity: rule.severity,
      message: buildMessage(
        rule.metric,
        valueFor(rule.metric, sample),
        rule.threshold,
        rule.serverName,
      ),
    }));
}