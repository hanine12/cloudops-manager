import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AlertsService } from './alerts.service.js';

describe('AlertsService', () => {
  // Fake Prisma: no database, each test sets what it returns.
  const prisma = {
    server: { findUnique: vi.fn() },
    alertRule: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    alert: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      createMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  let service: AlertsService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new AlertsService(prisma as unknown as PrismaService);
  });

  describe('createRule', () => {
    const dto = {
      serverId: 1,
      metric: 'CPU' as const,
      threshold: 90,
      severity: 'CRITICAL' as const,
    };

    it('rejects an unknown server', async () => {
      prisma.server.findUnique.mockResolvedValue(null);

      await expect(service.createRule(dto)).rejects.toThrow(NotFoundException);
      expect(prisma.alertRule.create).not.toHaveBeenCalled();
    });

    it('rejects an identical rule', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 1 });
      prisma.alertRule.findFirst.mockResolvedValue({ id: 9 });

      await expect(service.createRule(dto)).rejects.toThrow(ConflictException);
      expect(prisma.alertRule.create).not.toHaveBeenCalled();
    });

    it('creates the rule', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 1 });
      prisma.alertRule.findFirst.mockResolvedValue(null);
      prisma.alertRule.create.mockResolvedValue({ id: 5, ...dto });

      const result = await service.createRule(dto);

      expect(result).toMatchObject({ id: 5, threshold: 90 });
      expect(prisma.alertRule.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: dto }),
      );
    });
  });

  describe('findRules', () => {
    it('returns the page with its pagination meta', async () => {
      prisma.$transaction.mockResolvedValue([[{ id: 1 }], 7]);

      const result = await service.findRules({ page: 1, limit: 5 });

      expect(result.meta).toEqual({ total: 7, page: 1, limit: 5, totalPages: 2 });
    });

    it('builds the where clause from every filter', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findRules({
        page: 1,
        limit: 10,
        serverId: 2,
        metric: 'CPU',
        severity: 'HIGH',
        search: 'web',
      });

      expect(prisma.alertRule.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            serverId: 2,
            metric: 'CPU',
            severity: 'HIGH',
            server: { name: { contains: 'web', mode: 'insensitive' } },
          },
        }),
      );
    });
  });

  describe('findRule', () => {
    it('throws 404 when it does not exist', async () => {
      prisma.alertRule.findUnique.mockResolvedValue(null);

      await expect(service.findRule(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateRule', () => {
    const current = {
      id: 1,
      serverId: 2,
      metric: 'CPU',
      threshold: 90,
      severity: 'HIGH',
    };

    it('throws 404 when the rule does not exist', async () => {
      prisma.alertRule.findUnique.mockResolvedValue(null);

      await expect(service.updateRule(1, { threshold: 95 })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.alertRule.update).not.toHaveBeenCalled();
    });

    it('checks duplicates against the merged values, ignoring the rule itself', async () => {
      prisma.alertRule.findUnique.mockResolvedValue(current);
      prisma.alertRule.findFirst.mockResolvedValue(null);
      prisma.alertRule.update.mockResolvedValue({ ...current, threshold: 95 });

      await service.updateRule(1, { threshold: 95 });

      expect(prisma.alertRule.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            serverId: 2,
            metric: 'CPU',
            threshold: 95,
            severity: 'HIGH',
            id: { not: 1 },
          },
        }),
      );
      expect(prisma.alertRule.update).toHaveBeenCalled();
    });

    it('rejects a change that makes it identical to another rule', async () => {
      prisma.alertRule.findUnique.mockResolvedValue(current);
      prisma.alertRule.findFirst.mockResolvedValue({ id: 3 });

      await expect(service.updateRule(1, { threshold: 95 })).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.alertRule.update).not.toHaveBeenCalled();
    });
  });

  describe('removeRule', () => {
    it('throws 404 and deletes nothing when it does not exist', async () => {
      prisma.alertRule.findUnique.mockResolvedValue(null);

      await expect(service.removeRule(99)).rejects.toThrow(NotFoundException);
      expect(prisma.alertRule.delete).not.toHaveBeenCalled();
    });

    it('deletes an existing rule', async () => {
      prisma.alertRule.findUnique.mockResolvedValue({ id: 1 });
      prisma.alertRule.delete.mockResolvedValue({});

      await service.removeRule(1);

      expect(prisma.alertRule.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });
  });

  describe('findAlerts', () => {
    it('lists the newest incident first and returns the pagination meta', async () => {
      prisma.$transaction.mockResolvedValue([[{ id: 2 }, { id: 1 }], 12]);

      const result = await service.findAlerts({ page: 2, limit: 5 });

      expect(result.meta).toEqual({ total: 12, page: 2, limit: 5, totalPages: 3 });
      expect(prisma.alert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: 5,
          take: 5,
        }),
      );
    });

    it('builds the where clause from every filter', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAlerts({
        page: 1,
        limit: 10,
        status: 'OPEN',
        severity: 'CRITICAL',
        serverId: 4,
        search: 'cpu',
      });

      expect(prisma.alert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: 'OPEN',
            severity: 'CRITICAL',
            serverId: 4,
            message: { contains: 'cpu', mode: 'insensitive' },
          },
        }),
      );
    });
  });

  describe('resolve', () => {
    it('resolves an open incident and stamps the resolution time', async () => {
      prisma.alert.updateMany.mockResolvedValue({ count: 1 });
      prisma.alert.findUnique.mockResolvedValue({ id: 4, status: 'RESOLVED' });

      const result = await service.resolve(4);

      expect(result).toMatchObject({ id: 4, status: 'RESOLVED' });
      expect(prisma.alert.updateMany).toHaveBeenCalledWith({
        where: { id: 4, status: 'OPEN' },
        data: { status: 'RESOLVED', resolvedAt: expect.any(Date) },
      });
    });

    it('rejects an incident that is already resolved', async () => {
      prisma.alert.updateMany.mockResolvedValue({ count: 0 });
      prisma.alert.findUnique.mockResolvedValue({ id: 4 });

      await expect(service.resolve(4)).rejects.toThrow(ConflictException);
    });

    it('throws 404 for an unknown incident', async () => {
      prisma.alert.updateMany.mockResolvedValue({ count: 0 });
      prisma.alert.findUnique.mockResolvedValue(null);

      await expect(service.resolve(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('evaluate', () => {
    const rule = (over = {}) => ({
      id: 1,
      serverId: 3,
      metric: 'CPU',
      threshold: 90,
      severity: 'CRITICAL',
      server: { name: 'web-01' },
      ...over,
    });

    it('does nothing without samples, and does not query the database', async () => {
      await expect(service.evaluate([])).resolves.toBe(0);
      expect(prisma.alertRule.findMany).not.toHaveBeenCalled();
    });

    it('does nothing when the servers have no rules', async () => {
      prisma.alertRule.findMany.mockResolvedValue([]);

      await expect(
        service.evaluate([{ serverId: 3, cpu: 99, ram: 99 }]),
      ).resolves.toBe(0);
      expect(prisma.alert.findMany).not.toHaveBeenCalled();
      expect(prisma.alert.createMany).not.toHaveBeenCalled();
    });

    it('opens an incident when a rule is breached', async () => {
      prisma.alertRule.findMany.mockResolvedValue([rule()]);
      prisma.alert.findMany.mockResolvedValue([]);
      prisma.alert.createMany.mockResolvedValue({ count: 1 });

      const opened = await service.evaluate([{ serverId: 3, cpu: 95, ram: 40 }]);

      expect(opened).toBe(1);
      expect(prisma.alert.createMany).toHaveBeenCalledWith({
        data: [
          {
            ruleId: 1,
            serverId: 3,
            severity: 'CRITICAL',
            message: 'CPU at 95% exceeds the 90% threshold on web-01',
          },
        ],
      });
    });

    it('looks only at the OPEN incidents of the rules involved', async () => {
      prisma.alertRule.findMany.mockResolvedValue([rule({ id: 1 }), rule({ id: 2 })]);
      prisma.alert.findMany.mockResolvedValue([]);

      await service.evaluate([{ serverId: 3, cpu: 10, ram: 10 }]);

      expect(prisma.alert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'OPEN', ruleId: { in: [1, 2] } },
        }),
      );
    });

    it('does not open a duplicate while an incident is open', async () => {
      prisma.alertRule.findMany.mockResolvedValue([rule()]);
      prisma.alert.findMany.mockResolvedValue([{ ruleId: 1 }]);

      await expect(
        service.evaluate([{ serverId: 3, cpu: 99, ram: 40 }]),
      ).resolves.toBe(0);
      expect(prisma.alert.createMany).not.toHaveBeenCalled();
    });

    it('does not open an incident at or below the threshold', async () => {
      prisma.alertRule.findMany.mockResolvedValue([rule()]);
      prisma.alert.findMany.mockResolvedValue([]);

      await expect(
        service.evaluate([{ serverId: 3, cpu: 90, ram: 40 }]),
      ).resolves.toBe(0);
      expect(prisma.alert.createMany).not.toHaveBeenCalled();
    });

    it('opens one incident per breached rule, across servers', async () => {
      prisma.alertRule.findMany.mockResolvedValue([
        rule({ id: 1, serverId: 3 }),
        rule({ id: 2, serverId: 3, metric: 'RAM', threshold: 85, severity: 'HIGH' }),
        rule({ id: 3, serverId: 4, server: { name: 'db-01' } }),
      ]);
      prisma.alert.findMany.mockResolvedValue([]);
      prisma.alert.createMany.mockResolvedValue({ count: 3 });

      const opened = await service.evaluate([
        { serverId: 3, cpu: 95, ram: 91 },
        { serverId: 4, cpu: 99, ram: 10 },
      ]);

      expect(opened).toBe(3);
      const { data } = prisma.alert.createMany.mock.calls[0][0];
      expect(data.map((a: { ruleId: number }) => a.ruleId)).toEqual([1, 2, 3]);
    });
  });
});