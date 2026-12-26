import { ServiceUnavailableException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HealthController } from './health.controller.js';
import type { HealthService } from './health.service.js';

describe('HealthController', () => {
  const healthService = { check: vi.fn() };
  let controller: HealthController;

  beforeEach(() => {
    vi.resetAllMocks();
    controller = new HealthController(
      healthService as unknown as HealthService,
    );
  });

  it('returns the result when everything is fine', async () => {
    const ok = {
      status: 'ok',
      database: 'up',
      uptimeSeconds: 42,
      timestamp: '2026-12-25T00:00:00.000Z',
    };
    healthService.check.mockResolvedValue(ok);

    await expect(controller.check()).resolves.toEqual(ok);
  });

  it('answers 503 when the database is down', async () => {
    healthService.check.mockResolvedValue({
      status: 'error',
      database: 'down',
      uptimeSeconds: 42,
      timestamp: '2026-12-25T00:00:00.000Z',
    });

    await expect(controller.check()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
