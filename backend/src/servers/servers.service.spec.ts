import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ServersService } from './servers.service.js';

describe('ServersService', () => {
  const prisma = {
    server: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    project: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  };

  const dto = {
    name: 'web-01',
    provider: 'Hetzner',
    region: 'eu-central',
    cpu: 4,
    ram: 8,
    storage: 160,
    ip: '203.0.113.10',
    projectId: 1,
  };

  let service: ServersService;

  beforeEach(async () => {
    vi.resetAllMocks();
    service = new ServersService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    it('rejects an unknown project and creates nothing', async () => {
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(service.create(dto)).rejects.toThrow(NotFoundException);
      expect(prisma.server.create).not.toHaveBeenCalled();
    });

    it('creates the server when its project exists', async () => {
      prisma.project.findUnique.mockResolvedValue({ id: 1 });
      prisma.server.create.mockResolvedValue({ id: 7, ...dto });

      const result = await service.create(dto);

      expect(result).toMatchObject({ id: 7, name: 'web-01' });
      expect(prisma.server.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: dto }),
      );
    });
  });

  describe('findAll', () => {
    it('returns the page with its pagination metadata', async () => {
      prisma.$transaction.mockResolvedValue([[{ id: 1 }], 12]);

      const result = await service.findAll({ page: 3, limit: 5 });

      expect(result.meta).toEqual({
        total: 12,
        page: 3,
        limit: 5,
        totalPages: 3,
      });
      expect(prisma.server.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 5 }),
      );
    });

    it('applies no filter when none is given', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, limit: 10 });

      const { where } = prisma.server.findMany.mock.calls[0][0];
      expect(where).toEqual({});
    });

    it('builds the where clause from every filter', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll({
        page: 1,
        limit: 10,
        search: 'web',
        status: 'ONLINE',
        projectId: 3,
        provider: 'Hetzner',
        region: 'eu-central',
      });

      const { where } = prisma.server.findMany.mock.calls[0][0];
      expect(where).toMatchObject({
        status: 'ONLINE',
        projectId: 3,
        provider: { equals: 'Hetzner', mode: 'insensitive' },
        region: { equals: 'eu-central', mode: 'insensitive' },
      });
      expect(where.OR).toHaveLength(3);
    });
  });

  describe('findOne', () => {
    it('returns the server', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 5, name: 'web-01' });

      await expect(service.findOne(5)).resolves.toMatchObject({ id: 5 });
    });

    it('throws 404 when the server does not exist', async () => {
      prisma.server.findUnique.mockResolvedValue(null);

      await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('throws 404 and does not update a missing server', async () => {
      prisma.server.findUnique.mockResolvedValue(null);

      await expect(
        service.update(99, { status: 'OFFLINE' }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.server.update).not.toHaveBeenCalled();
    });

    it('does not check projects when the project does not change', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 5 });
      prisma.server.update.mockResolvedValue({ id: 5, status: 'OFFLINE' });

      await service.update(5, { status: 'OFFLINE' });

      expect(prisma.project.findUnique).not.toHaveBeenCalled();
      expect(prisma.server.update).toHaveBeenCalled();
    });

    it('rejects moving a server to an unknown project', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 5 });
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(service.update(5, { projectId: 99 })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.server.update).not.toHaveBeenCalled();
    });

    it('moves the server to an existing project', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 5 });
      prisma.project.findUnique.mockResolvedValue({ id: 2 });
      prisma.server.update.mockResolvedValue({ id: 5, projectId: 2 });

      await service.update(5, { projectId: 2 });

      expect(prisma.server.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 5 },
          data: { projectId: 2 },
        }),
      );
    });
  });

  describe('remove', () => {
    it('throws 404 and does not delete a missing server', async () => {
      prisma.server.findUnique.mockResolvedValue(null);

      await expect(service.remove(99)).rejects.toThrow(NotFoundException);
      expect(prisma.server.delete).not.toHaveBeenCalled();
    });

    it('deletes an existing server', async () => {
      prisma.server.findUnique.mockResolvedValue({ id: 5 });
      prisma.server.delete.mockResolvedValue({});

      await service.remove(5);

      expect(prisma.server.delete).toHaveBeenCalledWith({ where: { id: 5 } });
    });
  });
});
