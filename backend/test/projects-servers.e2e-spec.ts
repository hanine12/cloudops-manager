import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, closeTestApp, createTestApp, type TestApp } from './helpers.js';

describe('Projects and servers (integration)', () => {
  let ctx: TestApp;
  let projectId: number;
  let serverId: number;
  let secondServerId: number;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const anonymous = () => as(ctx.app);
  const admin = () => as(ctx.app, ctx.tokens.admin);
  const devops = () => as(ctx.app, ctx.tokens.devops);
  const viewer = () => as(ctx.app, ctx.tokens.viewer);

  const validServer = (over: Record<string, unknown> = {}) => ({
    name: 'web-01',
    provider: 'Hetzner',
    region: 'eu-central',
    cpu: 4,
    ram: 8,
    storage: 160,
    ip: '203.0.113.10',
    projectId,
    ...over,
  });

  describe('access control', () => {
    it('refuses a request without a token', async () => {
      const res = await anonymous().get('/projects');

      expect(res.status).toBe(401);
    });

    it('lets a viewer read the projects', async () => {
      const res = await viewer().get('/projects');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 10 });
    });

    it('stops a viewer from creating a project', async () => {
      const res = await viewer().post('/projects', { name: 'Hack' });

      expect(res.status).toBe(403);
    });

    it('lets a devops create a project', async () => {
      const res = await devops().post('/projects', { name: 'Core Platform' });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ name: 'Core Platform', status: 'ACTIVE' });
      projectId = res.body.id;
    });

    it('stops a devops from deleting a project', async () => {
      const res = await devops().delete(`/projects/${projectId}`);

      expect(res.status).toBe(403);
    });
  });

  describe('validation', () => {
    it('refuses an empty name', async () => {
      const res = await admin().post('/projects', { name: '' });

      expect(res.status).toBe(400);
    });

    it('refuses an unknown status', async () => {
      const res = await admin().post('/projects', { name: 'X', status: 'BROKEN' });

      expect(res.status).toBe(400);
    });
  });

  describe('pagination, search and filters', () => {
    beforeAll(async () => {
      for (const name of ['Alpha Shop', 'Beta Shop', 'Gamma']) {
        await devops().post('/projects', { name });
      }
    });

    it('returns the second page with its meta', async () => {
      const res = await viewer().get('/projects?limit=2&page=2');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.meta).toEqual({ total: 4, page: 2, limit: 2, totalPages: 2 });
    });

    it('searches the name, ignoring case', async () => {
      const res = await viewer().get('/projects?search=SHOP');

      expect(res.body.meta.total).toBe(2);
    });

    it('refuses a limit that is too large and an unknown status filter', async () => {
      const tooLarge = await viewer().get('/projects?limit=1000');
      const unknown = await viewer().get('/projects?status=BROKEN');

      expect(tooLarge.status).toBe(400);
      expect(unknown.status).toBe(400);
    });
  });

  describe('servers', () => {
    it('refuses a server for an unknown project', async () => {
      const res = await devops().post('/servers', validServer({ projectId: 999999 }));

      expect(res.status).toBe(404);
    });

    it('refuses an invalid IP address', async () => {
      const res = await devops().post('/servers', validServer({ ip: 'not-an-ip' }));

      expect(res.status).toBe(400);
    });

    it('stops a viewer from creating a server', async () => {
      const res = await viewer().post('/servers', validServer());

      expect(res.status).toBe(403);
    });

    it('lets a devops create a server, ONLINE by default', async () => {
      const res = await devops().post('/servers', validServer());

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ status: 'ONLINE', project: { name: 'Core Platform' } });
      serverId = res.body.id;
    });

    it('lets an admin create a second, offline server', async () => {
      const res = await admin().post(
        '/servers',
        validServer({ name: 'db-01', ip: '203.0.113.11', status: 'OFFLINE' }),
      );

      expect(res.status).toBe(201);
      secondServerId = res.body.id;
    });

    it('filters by status, by search and by project', async () => {
      const offline = await viewer().get('/servers?status=OFFLINE');
      const search = await viewer().get('/servers?search=web');
      const project = await viewer().get(`/servers?projectId=${projectId}`);

      expect(offline.body.meta.total).toBe(1);
      expect(offline.body.data[0].name).toBe('db-01');
      expect(search.body.meta.total).toBe(1);
      expect(project.body.meta.total).toBe(2);
    });

    it('lets a devops change a server status', async () => {
      const res = await devops().patch(`/servers/${serverId}`, { status: 'MAINTENANCE' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('MAINTENANCE');
    });

    it('stops a devops from deleting a server', async () => {
      const res = await devops().delete(`/servers/${secondServerId}`);

      expect(res.status).toBe(403);
    });

    it('lets an admin delete a server', async () => {
      const deleted = await admin().delete(`/servers/${secondServerId}`);
      const after = await admin().get(`/servers/${secondServerId}`);

      expect(deleted.status).toBe(200);
      expect(after.status).toBe(404);
    });
  });

  describe('cascade', () => {
    it('deletes the servers of a project together with the project', async () => {
      const deleted = await admin().delete(`/projects/${projectId}`);
      const server = await admin().get(`/servers/${serverId}`);

      expect(deleted.status).toBe(200);
      expect(server.status).toBe(404);
    });
  });
});