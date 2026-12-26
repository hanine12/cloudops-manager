import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, closeTestApp, createTestApp, type TestApp } from './helpers.js';

describe('Applications and environments (integration)', () => {
  let ctx: TestApp;
  let projectA: number;
  let serverA: number;
  let envA: number; // PROD of project A
  let envA2: number; // DEV of project A
  let envB: number; // PROD of project B
  let appId: number;

  beforeAll(async () => {
    ctx = await createTestApp();
    const admin = as(ctx.app, ctx.tokens.admin);

    projectA = (await admin.post('/projects', { name: 'Project A' })).body.id;
    const projectB = (await admin.post('/projects', { name: 'Project B' })).body.id;
    serverA = (
      await admin.post('/servers', {
        name: 'srv-a',
        provider: 'Hetzner',
        region: 'eu-central',
        cpu: 2,
        ram: 4,
        storage: 50,
        ip: '203.0.113.20',
        projectId: projectA,
      })
    ).body.id;
    envA = (await admin.post('/environments', { name: 'PROD', projectId: projectA })).body.id;
    envA2 = (await admin.post('/environments', { name: 'DEV', projectId: projectA })).body.id;
    envB = (await admin.post('/environments', { name: 'PROD', projectId: projectB })).body.id;
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const admin = () => as(ctx.app, ctx.tokens.admin);
  const devops = () => as(ctx.app, ctx.tokens.devops);
  const viewer = () => as(ctx.app, ctx.tokens.viewer);

  const newApp = (over: Record<string, unknown> = {}) => ({
    name: 'billing-api',
    version: '1.0.0',
    serverId: serverA,
    environmentId: envA,
    ...over,
  });

  it('lets a devops create an application, RUNNING by default', async () => {
    const res = await devops().post('/applications', newApp());

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      status: 'RUNNING',
      server: { name: 'srv-a', project: { name: 'Project A' } },
      environment: { name: 'PROD' },
    });
    appId = res.body.id;
  });

  it('refuses an environment of another project than the server', async () => {
    const res = await devops().post('/applications', newApp({ environmentId: envB }));

    expect(res.status).toBe(400);
  });

  it('refuses an unknown server and an unknown environment', async () => {
    const server = await devops().post('/applications', newApp({ serverId: 999999 }));
    const environment = await devops().post(
      '/applications',
      newApp({ environmentId: 999999 }),
    );

    expect(server.status).toBe(404);
    expect(environment.status).toBe(404);
  });

  it('stops a viewer from creating an application', async () => {
    const res = await viewer().post('/applications', newApp());

    expect(res.status).toBe(403);
  });

  it('lists, searches and filters by project', async () => {
    const byProject = await viewer().get(`/applications?projectId=${projectA}`);
    const search = await viewer().get('/applications?search=BILLING');
    const none = await viewer().get('/applications?search=nothing-like-this');

    expect(byProject.body.meta.total).toBe(1);
    expect(search.body.meta.total).toBe(1);
    expect(none.body.meta.total).toBe(0);
  });

  it('lets a devops change the status, then filters on it', async () => {
    const updated = await devops().patch(`/applications/${appId}`, { status: 'FAILED' });
    const failed = await viewer().get('/applications?status=FAILED');

    expect(updated.status).toBe(200);
    expect(updated.body.status).toBe('FAILED');
    expect(failed.body.meta.total).toBe(1);
  });

  it('refuses to move it to an environment of another project', async () => {
    const res = await devops().patch(`/applications/${appId}`, { environmentId: envB });

    expect(res.status).toBe(400);
  });

  it('allows moving it to another environment of the same project', async () => {
    const res = await devops().patch(`/applications/${appId}`, { environmentId: envA2 });

    expect(res.status).toBe(200);
    expect(res.body.environment.name).toBe('DEV');
  });

  it('allows one environment of each name per project', async () => {
    const res = await admin().post('/environments', { name: 'PROD', projectId: projectA });

    expect(res.status).toBe(409);
  });

  it('deletes only the applications of a deleted environment', async () => {
    const other = await devops().post('/applications', newApp({ name: 'worker' }));
    const deleted = await admin().delete(`/environments/${envA}`);
    const gone = await admin().get(`/applications/${other.body.id}`);
    const kept = await admin().get(`/applications/${appId}`);

    expect(deleted.status).toBe(200);
    expect(gone.status).toBe(404);
    expect(kept.status).toBe(200);
  });

  it('stops a devops from deleting, but not an admin', async () => {
    const byDevops = await devops().delete(`/applications/${appId}`);
    const byAdmin = await admin().delete(`/applications/${appId}`);

    expect(byDevops.status).toBe(403);
    expect(byAdmin.status).toBe(200);
  });
});