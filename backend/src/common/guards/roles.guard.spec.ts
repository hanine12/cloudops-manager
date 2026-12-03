import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { vi } from 'vitest';
import { RolesGuard } from './roles.guard.js';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: { getAllAndOverride: ReturnType<typeof vi.fn> };

  // Builds a fake HTTP execution context with an optional logged-in user.
  const makeContext = (user?: { role: Role }) =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = { getAllAndOverride: vi.fn() };
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('allows any user when the route has no @Roles()', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(makeContext({ role: Role.VIEWER }))).toBe(true);
  });

  it('allows any user when @Roles() is an empty list', () => {
    reflector.getAllAndOverride.mockReturnValue([]);

    expect(guard.canActivate(makeContext({ role: Role.VIEWER }))).toBe(true);
  });

  it('allows a user whose role is required', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);

    expect(guard.canActivate(makeContext({ role: Role.ADMIN }))).toBe(true);
  });

  it('allows any of several accepted roles', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN, Role.DEVOPS]);

    expect(guard.canActivate(makeContext({ role: Role.DEVOPS }))).toBe(true);
  });

  it('blocks a user whose role is not accepted', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN, Role.DEVOPS]);

    expect(() => guard.canActivate(makeContext({ role: Role.VIEWER }))).toThrow(
      ForbiddenException,
    );
  });

  it('blocks a request that has no user at all', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);

    expect(() => guard.canActivate(makeContext(undefined))).toThrow(
      ForbiddenException,
    );
  });
});