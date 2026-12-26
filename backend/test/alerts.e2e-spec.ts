import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, closeTestApp, createTestApp, type TestApp } from './helpers.js';

// The whole alert chain on a real database: rule, sample, incident, resolve,
// monitoring read-back and dashboard summary.
describe('Monitoring, alerts and dashboard (integration)', () => {
  let ctx: TestApp;
  let projectId: number;
  let serverId: number;
  let cpuRuleId: number;
  let firstIncidentId: number;

  beforeAll(async () => {
    ctx = await createTestApp();
    const admin = as(ctx.app, ctx.tokens.admin);

    projectId = (await admin.post('/projects', { name: 'Alerts Project' })).body.id;
    serverId = (
      await admin.post('/servers', {
        name: 'alerts-srv',
        provider: 'Hetzner',
        region: 'eu-central',
        cpu: 2,
        ram: 4,
        storage: 50,
        ip: '203.0.113.30',
        projectId,
      })
    ).body.id;
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const admin = () => as(ctx.app, ctx.tokens.admin);
  const devops = () => as(ctx.app, ctx.tokens.devops);
  const viewer = () => as(ctx.app, ctx.tokens.viewer);

  // A manual CPU and RAM sample: it triggers the same alert check as the simulator.
  const sample = (cpuUsage: number, ramUsage: number) =>
    devops().post(`/monitoring/servers/${serverId}/metrics`, { cpuUsage, ramUsage });

  const incidents = (query = '') =>
    viewer().get(`/alerts?serverId=${serverId}${query}`);

  describe('rules', () => {
    it('stops a viewer from creating a rule', async () => {
      const res = await viewer().post('/alerts/rules', {
        serverId,
        metric: 'CPU',
        threshold: 90,
        severity: 'CRITICAL',
      });

      expect(res.status).toBe(403);
    });

    it('lets a devops create a rule', async () => {
      const res = await devops().post('/alerts/rules', {
        serverId,
        metric: 'CPU',
        threshold: 90,
        severity: 'CRITICAL',
      });

      expect(res.status).toBe(201);
      expect(res.body.server.name).toBe('alerts-srv');
      cpuRuleId = res.body.id;
    });

    it('refuses an identical rule and a threshold above 100', async () => {
      const duplicate = await devops().post('/alerts/rules', {
        serverId,
        metric: 'CPU',
        threshold: 90,
        severity: 'CRITICAL',
      });
      const tooHigh = await devops().post('/alerts/rules', {
        serverId,
        metric: 'RAM',
        threshold: 150,
        severity: 'LOW',
      });

      expect(duplicate.status).toBe(409);
      expect(tooHigh.status).toBe(400);
    });
  });

  describe('incidents opened by samples', () => {
    it('opens nothing below or exactly at the threshold', async () => {
      expect((await sample(50, 50)).status).toBe(201);
      expect((await sample(90, 50)).status).toBe(201);

      expect((await incidents()).body.meta.total).toBe(0);
    });

    it('opens one incident above the threshold', async () => {
      expect((await sample(95, 50)).status).toBe(201);

      const res = await incidents();
      expect(res.body.meta.total).toBe(1);
      expect(res.body.data[0]).toMatchObject({
        status: 'OPEN',
        severity: 'CRITICAL',
        message: 'CPU at 95% exceeds the 90% threshold on alerts-srv',
        resolvedAt: null,
      });
      firstIncidentId = res.body.data[0].id;
    });

    it('does not open a duplicate while the incident is open', async () => {
      await sample(96, 50);

      expect((await incidents()).body.meta.total).toBe(1);
    });

    it('stops a viewer from resolving an incident', async () => {
      const res = await viewer().patch(`/alerts/${firstIncidentId}/resolve`);

      expect(res.status).toBe(403);
    });

    it('lets a devops resolve it, once', async () => {
      const first = await devops().patch(`/alerts/${firstIncidentId}/resolve`);
      const second = await devops().patch(`/alerts/${firstIncidentId}/resolve`);

      expect(first.status).toBe(200);
      expect(first.body.status).toBe('RESOLVED');
      expect(first.body.resolvedAt).not.toBeNull();
      expect(second.status).toBe(409);
    });

    it('opens a NEW incident when the breach continues after the resolve', async () => {
      await sample(97, 50);

      const all = await incidents();
      const open = await incidents('&status=OPEN');
      expect(all.body.meta.total).toBe(2);
      expect(open.body.meta.total).toBe(1);
    });

    it('watches RAM with its own rule and severity', async () => {
      const rule = await devops().post('/alerts/rules', {
        serverId,
        metric: 'RAM',
        threshold: 80,
        severity: 'HIGH',
      });
      await sample(10, 85);

      const high = await incidents('&severity=HIGH');
      expect(rule.status).toBe(201);
      expect(high.body.meta.total).toBe(1);
      expect(high.body.data[0].message).toBe(
        'RAM at 85% exceeds the 80% threshold on alerts-srv',
      );
    });

    it('filters the history by status and by search', async () => {
      const resolved = await incidents('&status=RESOLVED');
      const open = await incidents('&status=OPEN');
      const search = await incidents('&search=ram');

      expect(resolved.body.meta.total).toBe(1);
      expect(open.body.meta.total).toBe(2);
      expect(search.body.meta.total).toBe(1);
    });
  });

  describe('monitoring read-back', () => {
    it('returns chart points and the latest raw sample', async () => {
      const res = await viewer().get(`/monitoring/servers/${serverId}/metrics?minutes=5`);

      expect(res.status).toBe(200);
      expect(res.body.points.length).toBeGreaterThanOrEqual(1);
      expect(res.body.latest).toMatchObject({ cpu: 10, ram: 85 });
    });

    it('reports an availability of 100% for a server that just reported', async () => {
      const res = await viewer().get(`/monitoring/servers/${serverId}/uptime`);

      expect(res.status).toBe(200);
      expect(res.body.availability).toBe(100);
      expect(res.body.upMinutes).toBeGreaterThanOrEqual(1);
    });
  });

  describe('dashboard summary', () => {
    it('summarises the project with real SQL', async () => {
      const res = await viewer().get(`/dashboard/summary?projectId=${projectId}`);

      expect(res.status).toBe(200);
      expect(res.body.counts.servers).toMatchObject({ total: 1, online: 1, offline: 0 });
      expect(res.body.alerts.open).toBe(2);
      expect(res.body.alerts.bySeverity).toMatchObject({ CRITICAL: 1, HIGH: 1, LOW: 0 });
      expect(res.body.alerts.recent).toHaveLength(3);
      expect(res.body.usage.cpu).not.toBeNull();
      expect(res.body.history.points.length).toBeGreaterThanOrEqual(1);
      expect(res.body.availability.servers[0].availability).toBe(100);
    });

    it('refuses an unknown project', async () => {
      const res = await viewer().get('/dashboard/summary?projectId=999999');

      expect(res.status).toBe(404);
    });
  });

  describe('deleting a rule', () => {
    it('stops a devops from deleting a rule', async () => {
      const res = await devops().delete(`/alerts/rules/${cpuRuleId}`);

      expect(res.status).toBe(403);
    });

    it('deletes the incidents of the rule together with it', async () => {
      const deleted = await admin().delete(`/alerts/rules/${cpuRuleId}`);
      const after = await incidents();

      expect(deleted.status).toBe(200);
      expect(after.body.meta.total).toBe(1);
      expect(after.body.data[0].rule.metric).toBe('RAM');
    });
  });
});