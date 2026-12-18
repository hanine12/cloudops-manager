import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ApplicationsService } from './applications.service.js';

describe('ApplicationsService', () => {
  // Fake Prisma: no database, each test sets what it returns.
  const prisma = {
    server: { findUnique: vi.fn() },
    environment: { findUnique: vi.fn() },
    application: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  let service: ApplicationsService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new ApplicationsService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    const dto = {
      name: 'billing-api',
      version: '1.0.0',
      serverId: 2,
      environmentId: 3,
    };

    it('rejects an unknown server', async () => {
      prisma.server.findUnique.mockResolvedValue(null);
      prisma.environment.findUnique.mockResolvedValue({ id: 3, projectId: 1 });

      await expect(service.create(dto)).rejects.toThrow(NotFoundException);
      expect(prisma.application.create).not.toHaveBeenCalled();
    });

    it('rejects an unknown environment', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 2, projectId: 1 });
      prisma.environment.findUnique.mockResolvedValue(null);

      await expect(service.create(dto)).rejects.toThrow(NotFoundException);
      expect(prisma.application.create).not.toHaveBeenCalled();
    });

    it('rejects an environment of another project than the server', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 2, projectId: 1 });
      prisma.environment.findUnique.mockResolvedValue({ id: 3, projectId: 2 });

      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
      expect(prisma.application.create).not.toHaveBeenCalled();
    });

    it('creates the application when server and environment match', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 2, projectId: 1 });
      prisma.environment.findUnique.mockResolvedValue({ id: 3, projectId: 1 });
      prisma.application.create.mockResolvedValue({ id: 9, ...dto });

      const result = await service.create(dto);

      expect(result).toMatchObject({ id: 9, name: 'billing-api' });
      expect(prisma.application.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: dto }),
      );
    });
  });

  describe('findAll', () => {
    it('returns the page with its pagination meta', async () => {
      prisma.$transaction.mockResolvedValue([[{ id: 11 }], 25]);

      const result = await service.findAll({ page: 2, limit: 10 });

      expect(result.data).toEqual([{ id: 11 }]);
      expect(result.meta).toEqual({ total: 25, page: 2, limit: 10, totalPages: 3 });
      expect(prisma.application.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 }),
      );
    });

    it('builds the where clause from every filter', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll({
        page: 1,
        limit: 10,
        search: 'api',
        status: 'RUNNING',
        serverId: 3,
        environmentId: 4,
        projectId: 5,
      });

      const { where } = prisma.application.findMany.mock.calls[0][0];
      expect(where).toMatchObject({
        status: 'RUNNING',
        serverId: 3,
        environmentId: 4,
        server: { projectId: 5 },
      });
      expect(where.OR).toHaveLength(2); // name or version
    });
  });

  describe('findOne', () => {
    it('throws 404 when it does not exist', async () => {
      prisma.application.findUnique.mockResolvedValue(null);

      await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    const current = { id: 1, serverId: 2, environmentId: 3 };

    it('throws 404 when the application does not exist', async () => {
      prisma.application.findUnique.mockResolvedValue(null);

      await expect(service.update(1, { status: 'FAILED' })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.application.update).not.toHaveBeenCalled();
    });

    it('skips the project check when server and environment do not change', async () => {
      prisma.application.findUnique.mockResolvedValue(current);
      prisma.application.update.mockResolvedValue({ ...current, status: 'FAILED' });

      await service.update(1, { status: 'FAILED' });

      expect(prisma.server.findUnique).not.toHaveBeenCalled();
      expect(prisma.environment.findUnique).not.toHaveBeenCalled();
      expect(prisma.application.update).toHaveBeenCalled();
    });

    it('rejects moving to an environment of another project', async () => {
      prisma.application.findUnique.mockResolvedValue(current);
      prisma.server.findUnique.mockResolvedValue({ id: 2, projectId: 1 });
      prisma.environment.findUnique.mockResolvedValue({ id: 9, projectId: 2 });

      await expect(service.update(1, { environmentId: 9 })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.application.update).not.toHaveBeenCalled();
    });

    it('allows moving to another environment of the same project', async () => {
      prisma.application.findUnique.mockResolvedValue(current);
      prisma.server.findUnique.mockResolvedValue({ id: 2, projectId: 1 });
      prisma.environment.findUnique.mockResolvedValue({ id: 9, projectId: 1 });
      prisma.application.update.mockResolvedValue({ ...current, environmentId: 9 });

      await service.update(1, { environmentId: 9 });

      expect(prisma.application.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 1 }, data: { environmentId: 9 } }),
      );
    });
  });

  describe('remove', () => {
    it('throws 404 and deletes nothing when it does not exist', async () => {
      prisma.application.findUnique.mockResolvedValue(null);

      await expect(service.remove(99)).rejects.toThrow(NotFoundException);
      expect(prisma.application.delete).not.toHaveBeenCalled();
    });

    it('deletes an existing application', async () => {
      prisma.application.findUnique.mockResolvedValue({ id: 1 });
      prisma.application.delete.mockResolvedValue({});

      await service.remove(1);

      expect(prisma.application.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });
  });
});