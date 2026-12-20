import { NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { MonitoringService } from './monitoring.service.js';
import type { AlertsService } from '../alerts/alerts.service.js';
describe('MonitoringService', () => {
  // Fake Prisma: no database, each test sets what it returns.
  const prisma = {
    server: { findUnique: vi.fn(), findMany: vi.fn() },
    metric: {
      findMany: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    $queryRaw: vi.fn(),
  };
  const alerts = { evaluate: vi.fn() };
  const NOW = new Date('2026-01-01T10:10:00.000Z');
  const server = { id: 3, name: 'web-01', status: 'ONLINE' };

  let service: MonitoringService;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(NOW); // a frozen clock makes every date predictable
    service = new MonitoringService(
      prisma as unknown as PrismaService,
      alerts as unknown as AlertsService,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getMetrics', () => {
    it('throws 404 for an unknown server', async () => {
      prisma.server.findUnique.mockResolvedValue(null);

      await expect(service.getMetrics(3, { minutes: 5 })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.metric.findMany).not.toHaveBeenCalled();
    });

    it('reads only the requested window', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      prisma.metric.findMany.mockResolvedValue([]);

      await service.getMetrics(3, { minutes: 5 });

      expect(prisma.metric.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            serverId: 3,
            timestamp: { gte: new Date('2026-01-01T10:05:00.000Z') },
          },
        }),
      );
    });

    it('returns chart points and the last raw sample', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      prisma.metric.findMany.mockResolvedValue([
        { timestamp: new Date('2026-01-01T10:09:40.000Z'), cpuUsage: 40, ramUsage: 50 },
        { timestamp: new Date('2026-01-01T10:09:50.000Z'), cpuUsage: 60, ramUsage: 70 },
      ]);

      const result = await service.getMetrics(3, { minutes: 5 });

      expect(result.bucketSeconds).toBe(10);
      expect(result.points).toEqual([
        { timestamp: '2026-01-01T10:09:40.000Z', cpu: 40, ram: 50 },
        { timestamp: '2026-01-01T10:09:50.000Z', cpu: 60, ram: 70 },
      ]);
      expect(result.latest).toEqual({
        timestamp: '2026-01-01T10:09:50.000Z',
        cpu: 60,
        ram: 70,
      });
    });

    it('returns no points and no latest sample when there is no data', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      prisma.metric.findMany.mockResolvedValue([]);

      const result = await service.getMetrics(3, { minutes: 60 });

      expect(result.points).toEqual([]);
      expect(result.latest).toBeNull();
    });
  });

  describe('getUptime', () => {
    it('throws 404 for an unknown server', async () => {
      prisma.server.findUnique.mockResolvedValue(null);

      await expect(service.getUptime(3, { hours: 24 })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('says "no data" (null), not 0%, when nothing was reported', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      prisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getUptime(3, { hours: 24 });

      expect(result.availability).toBeNull();
      expect(result.totalMinutes).toBe(0);
    });

    it('measures availability from the first sample of the window', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      prisma.$queryRaw.mockResolvedValue([
        {
          serverId: 3,
          upMinutes: 9,
          firstSample: new Date('2026-01-01T10:00:00.000Z'),
          lastSample: new Date('2026-01-01T10:09:50.000Z'),
        },
      ]);

      const result = await service.getUptime(3, { hours: 24 });

      expect(result).toMatchObject({
        availability: 90,
        upMinutes: 9,
        totalMinutes: 10,
        status: 'ONLINE',
        firstSampleAt: '2026-01-01T10:00:00.000Z',
        lastSampleAt: '2026-01-01T10:09:50.000Z',
      });
    });

    it('never reports more than 100%', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      // 3 distinct minutes touched by a window of only 90 seconds
      prisma.$queryRaw.mockResolvedValue([
        {
          serverId: 3,
          upMinutes: 3,
          firstSample: new Date('2026-01-01T10:08:30.000Z'),
          lastSample: new Date('2026-01-01T10:09:55.000Z'),
        },
      ]);

      const result = await service.getUptime(3, { hours: 24 });

      expect(result.availability).toBe(100);
    });
  });

  describe('record', () => {
    it('throws 404 for an unknown server and stores nothing', async () => {
      prisma.server.findUnique.mockResolvedValue(null);

      await expect(
        service.record(3, { cpuUsage: 50, ramUsage: 60 }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.metric.create).not.toHaveBeenCalled();
    });

    it('stores the sample for the server', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      prisma.metric.create.mockResolvedValue({ id: 1, serverId: 3 });

      await service.record(3, { cpuUsage: 50, ramUsage: 60 });

      expect(prisma.metric.create).toHaveBeenCalledWith({
        data: { serverId: 3, cpuUsage: 50, ramUsage: 60 },
      });
    });
  });

  describe('simulateOnce', () => {
    it('does nothing when no server is online', async () => {
      prisma.server.findMany.mockResolvedValue([]);

      await expect(service.simulateOnce()).resolves.toBe(0);
      expect(prisma.metric.createMany).not.toHaveBeenCalled();
    });

    it('only looks at ONLINE servers', async () => {
      prisma.server.findMany.mockResolvedValue([]);

      await service.simulateOnce();

      expect(prisma.server.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'ONLINE' } }),
      );
    });

    it('creates one valid sample per online server', async () => {
      prisma.server.findMany.mockResolvedValue([
        { id: 1, name: 'a' },
        { id: 2, name: 'b' },
      ]);
      prisma.metric.createMany.mockResolvedValue({ count: 2 });

      await expect(service.simulateOnce()).resolves.toBe(2);

      const { data } = prisma.metric.createMany.mock.calls[0][0];
      expect(data.map((d: { serverId: number }) => d.serverId)).toEqual([1, 2]);
      for (const d of data) {
        expect(d.cpuUsage).toBeGreaterThanOrEqual(1);
        expect(d.cpuUsage).toBeLessThanOrEqual(100);
        expect(d.ramUsage).toBeGreaterThanOrEqual(1);
        expect(d.ramUsage).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('purgeOld', () => {
    it('deletes samples older than 24 hours and returns how many', async () => {
      prisma.metric.deleteMany.mockResolvedValue({ count: 42 });

      await expect(service.purgeOld()).resolves.toBe(42);
      expect(prisma.metric.deleteMany).toHaveBeenCalledWith({
        where: { timestamp: { lt: new Date('2025-12-31T10:10:00.000Z') } },
      });
    });
  });
});