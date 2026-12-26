import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ProjectsService } from './projects.service.js';

describe('ProjectsService', () => {
  const prisma = {
    project: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  let service: ProjectsService;

  beforeEach(async () => {
    vi.resetAllMocks();
    service = new ProjectsService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    it('creates and returns the project', async () => {
      const dto = { name: 'Web Shop', description: 'Main store' };
      prisma.project.create.mockResolvedValue({ id: 1, ...dto });

      const result = await service.create(dto);

      expect(result).toMatchObject({ id: 1, name: 'Web Shop' });
      expect(prisma.project.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: dto }),
      );
    });
  });

  describe('findAll', () => {
    it('returns the page with its pagination metadata', async () => {
      prisma.$transaction.mockResolvedValue([[{ id: 11 }], 25]);

      const result = await service.findAll({ page: 2, limit: 10 });

      expect(result.data).toEqual([{ id: 11 }]);
      expect(result.meta).toEqual({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
      });
      expect(prisma.project.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 }),
      );
    });

    it('applies no filter when none is given', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, limit: 10 });

      const { where } = prisma.project.findMany.mock.calls[0][0];
      expect(where).toEqual({});
    });

    it('filters by status and searches the name and description', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll({
        page: 1,
        limit: 10,
        search: 'shop',
        status: 'ARCHIVED',
      });

      const { where } = prisma.project.findMany.mock.calls[0][0];
      expect(where.status).toBe('ARCHIVED');
      expect(where.OR).toHaveLength(2);
    });
  });

  describe('findOne', () => {
    it('returns the project', async () => {
      prisma.project.findUnique.mockResolvedValue({ id: 3, name: 'Web Shop' });

      await expect(service.findOne(3)).resolves.toMatchObject({ id: 3 });
    });

    it('throws 404 when the project does not exist', async () => {
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('throws 404 and does not update a missing project', async () => {
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(service.update(99, { name: 'New' })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.project.update).not.toHaveBeenCalled();
    });

    it('updates an existing project', async () => {
      prisma.project.findUnique.mockResolvedValue({ id: 1 });
      prisma.project.update.mockResolvedValue({ id: 1, name: 'New' });

      await service.update(1, { name: 'New' });

      expect(prisma.project.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: { name: 'New' },
        }),
      );
    });
  });

  describe('remove', () => {
    it('throws 404 and does not delete a missing project', async () => {
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(service.remove(99)).rejects.toThrow(NotFoundException);
      expect(prisma.project.delete).not.toHaveBeenCalled();
    });

    it('deletes an existing project', async () => {
      prisma.project.findUnique.mockResolvedValue({ id: 1 });
      prisma.project.delete.mockResolvedValue({});

      const result = await service.remove(1);

      expect(prisma.project.delete).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(result.message).toContain('1');
    });
  });
});
