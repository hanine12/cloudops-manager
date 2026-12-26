import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { HealthService } from './health.service.js';

describe('HealthService', () => {
  const prisma = { $queryRaw: vi.fn() };
  let service: HealthService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new HealthService(prisma as unknown as PrismaService);
  });

  it('says ok when the database answers', async () => {
    prisma.$queryRaw.mockResolvedValue([{ result: 1 }]);

    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('up');
  });

  it('says error when the database does not answer', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.database).toBe('down');
  });

  it('includes uptime and an ISO timestamp', async () => {
    prisma.$queryRaw.mockResolvedValue([]);

    const result = await service.check();

    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
  });
});
