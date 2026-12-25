import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PASSWORD,
  USERS,
  as,
  closeTestApp,
  createTestApp,
  type TestApp,
} from './helpers.js';

describe('Auth and users (integration)', () => {
  let ctx: TestApp;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('register', () => {
    it('creates a VIEWER account and returns a token', async () => {
      const res = await as(ctx.app).post('/auth/register', {
        name: 'New Person',
        email: 'new@e2e.test',
        password: 'StrongPass123',
      });

      expect([200, 201]).toContain(res.status);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({ email: 'new@e2e.test', role: 'VIEWER' });
      expect(res.body.user).not.toHaveProperty('passwordHash');
    });

    it('ignores a role sent in the request', async () => {
      const res = await as(ctx.app).post('/auth/register', {
        name: 'Sneaky',
        email: 'sneaky@e2e.test',
        password: 'StrongPass123',
        role: 'ADMIN',
      });

      expect(res.body.user?.role).toBe('VIEWER');
    });

    it('refuses an email that is already used', async () => {
      const res = await as(ctx.app).post('/auth/register', {
        name: 'Copy',
        email: USERS.admin,
        password: 'StrongPass123',
      });

      expect(res.status).toBe(409);
    });

    it('refuses a short password and a bad email', async () => {
      const short = await as(ctx.app).post('/auth/register', {
        name: 'Short',
        email: 'short@e2e.test',
        password: '123',
      });
      const bad = await as(ctx.app).post('/auth/register', {
        name: 'Bad',
        email: 'not-an-email',
        password: 'StrongPass123',
      });

      expect(short.status).toBe(400);
      expect(bad.status).toBe(400);
    });
  });

  describe('login', () => {
    it('returns a token for good credentials', async () => {
      const res = await as(ctx.app).post('/auth/login', {
        email: USERS.devops,
        password: PASSWORD,
      });

      expect([200, 201]).toContain(res.status);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({ email: USERS.devops, role: 'DEVOPS' });
    });

    it('refuses a wrong password', async () => {
      const res = await as(ctx.app).post('/auth/login', {
        email: USERS.devops,
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
    });

    it('refuses an unknown email with the same message', async () => {
      const wrongPassword = await as(ctx.app).post('/auth/login', {
        email: USERS.devops,
        password: 'WrongPassword!',
      });
      const unknownEmail = await as(ctx.app).post('/auth/login', {
        email: 'nobody@e2e.test',
        password: PASSWORD,
      });

      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    });
  });

  describe('me', () => {
    it('returns the profile of the logged-in user', async () => {
      const res = await as(ctx.app, ctx.tokens.viewer).get('/auth/me');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ email: USERS.viewer, role: 'VIEWER' });
      expect(res.body).not.toHaveProperty('passwordHash');
    });

    it('refuses a request without a token', async () => {
      const res = await as(ctx.app).get('/auth/me');

      expect(res.status).toBe(401);
    });

    it('refuses a token that is not valid', async () => {
      const res = await as(ctx.app, 'not.a.token').get('/auth/me');

      expect(res.status).toBe(401);
    });
  });

  describe('users (Admin only)', () => {
    it('lets an admin list the users, without any password hash', async () => {
      const res = await as(ctx.app, ctx.tokens.admin).get('/users');

      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThanOrEqual(3);
      for (const user of res.body) {
        expect(user).not.toHaveProperty('passwordHash');
      }
    });

    it('refuses a devops and a viewer', async () => {
      const devops = await as(ctx.app, ctx.tokens.devops).get('/users');
      const viewer = await as(ctx.app, ctx.tokens.viewer).get('/users');

      expect(devops.status).toBe(403);
      expect(viewer.status).toBe(403);
    });

    it('gives the light options list to a devops but not to a viewer', async () => {
      const devops = await as(ctx.app, ctx.tokens.devops).get('/users/options');
      const viewer = await as(ctx.app, ctx.tokens.viewer).get('/users/options');

      expect(devops.status).toBe(200);
      expect(Object.keys(devops.body[0]).sort()).toEqual(['email', 'id', 'name', 'role']);
      expect(viewer.status).toBe(403);
    });
  });
});