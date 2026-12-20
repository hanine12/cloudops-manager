import { Logger, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlertsService } from '../alerts/alerts.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { MonitoringService } from './monitoring.service.js';

// The alert check that runs after every sample.
describe('MonitoringService alert hook', () => {
  const prisma = {
    server: { findUnique: vi.fn(), findMany: vi.fn() },
    metric: { create: vi.fn(), createMany: vi.fn() },
  };
  const alerts = { evaluate: vi.fn() };

  let service: MonitoringService;

  beforeEach(() => {
    vi.resetAllMocks();
    // A failing check is logged: keep the test output quiet.
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    service = new MonitoringService(
      prisma as unknown as PrismaService,
      alerts as unknown as AlertsService,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('simulateOnce', () => {
    const servers = [
      { id: 1, name: 'a' },
      { id: 2, name: 'b' },
    ];

    it('checks the alerts with the samples it just created', async () => {
      prisma.server.findMany.mockResolvedValue(servers);
      prisma.metric.createMany.mockResolvedValue({ count: 2 });

      await service.simulateOnce();

      expect(alerts.evaluate).toHaveBeenCalledTimes(1);
      const samples = alerts.evaluate.mock.calls[0][0];
      expect(samples.map((s: { serverId: number }) => s.serverId)).toEqual([1, 2]);
      for (const s of samples) {
        expect(typeof s.cpu).toBe('number');
        expect(typeof s.ram).toBe('number');
      }
    });

    it('saves the samples before checking the alerts', async () => {
      prisma.server.findMany.mockResolvedValue(servers);
      prisma.metric.createMany.mockResolvedValue({ count: 2 });

      await service.simulateOnce();

      expect(prisma.metric.createMany.mock.invocationCallOrder[0]).toBeLessThan(
        alerts.evaluate.mock.invocationCallOrder[0],
      );
    });

    it('does not check anything when no server is online', async () => {
      prisma.server.findMany.mockResolvedValue([]);

      await service.simulateOnce();

      expect(alerts.evaluate).not.toHaveBeenCalled();
    });

    it('keeps the samples even if the alert check fails', async () => {
      prisma.server.findMany.mockResolvedValue(servers);
      prisma.metric.createMany.mockResolvedValue({ count: 2 });
      alerts.evaluate.mockRejectedValue(new Error('alerts down'));

      await expect(service.simulateOnce()).resolves.toBe(2);
      expect(prisma.metric.createMany).toHaveBeenCalled();
    });
  });

  describe('record', () => {
    const server = { id: 3, name: 'web-01', status: 'OFFLINE' };

    it('checks the alerts with the values that were recorded', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      prisma.metric.create.mockResolvedValue({ id: 1 });

      await service.record(3, { cpuUsage: 95, ramUsage: 40 });

      expect(alerts.evaluate).toHaveBeenCalledWith([
        { serverId: 3, cpu: 95, ram: 40 },
      ]);
    });

    it('returns the stored sample even if the alert check fails', async () => {
      prisma.server.findUnique.mockResolvedValue(server);
      prisma.metric.create.mockResolvedValue({ id: 1, serverId: 3 });
      alerts.evaluate.mockRejectedValue(new Error('alerts down'));

      await expect(
        service.record(3, { cpuUsage: 95, ramUsage: 40 }),
      ).resolves.toMatchObject({ id: 1 });
    });

    it('does not check anything for an unknown server', async () => {
      prisma.server.findUnique.mockResolvedValue(null);

      await expect(
        service.record(3, { cpuUsage: 95, ramUsage: 40 }),
      ).rejects.toThrow(NotFoundException);
      expect(alerts.evaluate).not.toHaveBeenCalled();
    });
  });
});