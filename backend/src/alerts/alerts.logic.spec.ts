import { describe, expect, it } from 'vitest';
import {
  breachedAlerts,
  buildMessage,
  isBreached,
  valueFor,
  type RuleLite,
} from './alerts.logic.js';

const rule = (over: Partial<RuleLite> = {}): RuleLite => ({
  id: 1,
  serverId: 3,
  metric: 'CPU',
  threshold: 90,
  severity: 'CRITICAL',
  serverName: 'web-01',
  ...over,
});

const sample = { serverId: 3, cpu: 95, ram: 40 };

describe('valueFor', () => {
  it('picks the value of the watched metric', () => {
    expect(valueFor('CPU', sample)).toBe(95);
    expect(valueFor('RAM', sample)).toBe(40);
  });
});

describe('isBreached', () => {
  it('is true strictly above the threshold', () => {
    expect(isBreached(90.1, 90)).toBe(true);
  });

  it('is false exactly at the threshold', () => {
    expect(isBreached(90, 90)).toBe(false);
  });

  it('is false below the threshold', () => {
    expect(isBreached(10, 90)).toBe(false);
  });
});

describe('buildMessage', () => {
  it('names the metric, the value, the threshold and the server', () => {
    expect(buildMessage('CPU', 95.5, 90, 'web-01')).toBe(
      'CPU at 95.5% exceeds the 90% threshold on web-01',
    );
  });
});

describe('breachedAlerts', () => {
  it('returns nothing when no rule is breached', () => {
    expect(breachedAlerts([rule()], { ...sample, cpu: 50 }, new Set())).toEqual(
      [],
    );
  });

  it('opens an incident with the severity and message of the rule', () => {
    expect(breachedAlerts([rule()], sample, new Set())).toEqual([
      {
        ruleId: 1,
        serverId: 3,
        severity: 'CRITICAL',
        message: 'CPU at 95% exceeds the 90% threshold on web-01',
      },
    ]);
  });

  it('does not open a second incident while one is already open', () => {
    expect(breachedAlerts([rule()], sample, new Set([1]))).toEqual([]);
  });

  it('ignores the rules of other servers', () => {
    expect(breachedAlerts([rule({ serverId: 4 })], sample, new Set())).toEqual(
      [],
    );
  });

  it('watches RAM for a RAM rule', () => {
    const result = breachedAlerts(
      [rule({ id: 2, metric: 'RAM', threshold: 85, severity: 'HIGH' })],
      { ...sample, ram: 91 },
      new Set(),
    );

    expect(result).toHaveLength(1);
    expect(result[0].message).toBe('RAM at 91% exceeds the 85% threshold on web-01');
  });

  it('does not mix up CPU and RAM', () => {
    // CPU is high but the rule watches RAM, which is low
    expect(
      breachedAlerts([rule({ metric: 'RAM' })], sample, new Set()),
    ).toEqual([]);
  });

  it('opens one incident per breached rule, each with its own severity', () => {
    const rules = [
      rule({ id: 1, threshold: 70, severity: 'MEDIUM' }),
      rule({ id: 2, threshold: 90, severity: 'CRITICAL' }),
      rule({ id: 3, threshold: 99, severity: 'LOW' }),
    ];

    const result = breachedAlerts(rules, sample, new Set());

    expect(result.map((alert) => alert.ruleId)).toEqual([1, 2]);
    expect(result.map((alert) => alert.severity)).toEqual(['MEDIUM', 'CRITICAL']);
  });

  it('skips only the rules that already have an open incident', () => {
    const rules = [rule({ id: 1 }), rule({ id: 2, threshold: 80 })];

    const result = breachedAlerts(rules, sample, new Set([1]));

    expect(result.map((alert) => alert.ruleId)).toEqual([2]);
  });
});