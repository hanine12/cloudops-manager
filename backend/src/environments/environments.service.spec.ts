import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { EnvironmentsService } from './environments.service.js';

describe('EnvironmentsService', () => {
  // Fake Prisma: no database, each test sets what it returns.
  const prisma = {
    project: { findUnique: vi.fn() },
    environment: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
  };

  let service: EnvironmentsService;

  // What Prisma throws when a unique constraint is violated.
  const uniqueError = () =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });

  beforeEach(() => {
    vi.resetAllMocks();
    service = new EnvironmentsService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    const dto = { name: 'PROD' as const, projectId: 1 };

    it('rejects an unknown project', async () => {
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(service.create(dto)).rejects.toThrow(NotFoundException);
      expect(prisma.environment.create).not.toHaveBeenCalled();
    });

    it('creates the environment for an existing project', async () => {
      prisma.project.findUnique.mockResolvedValue({ id: 1 });
      prisma.environment.create.mockResolvedValue({ id: 5, ...dto });

      const result = await service.create(dto);

      expect(result).toMatchObject({ id: 5, name: 'PROD', projectId: 1 });
      expect(prisma.environment.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: dto }),
      );
    });

    it('turns a duplicate name in the same project into a 409', async () => {
      prisma.project.findUnique.mockResolvedValue({ id: 1 });
      prisma.environment.create.mockRejectedValue(uniqueError());

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
    });

    it('does not hide unexpected errors', async () => {
      prisma.project.findUnique.mockResolvedValue({ id: 1 });
      prisma.environment.create.mockRejectedValue(new Error('db down'));

      await expect(service.create(dto)).rejects.toThrow('db down');
    });
  });

  describe('findAll', () => {
    it('filters by project and name', async () => {
      prisma.environment.findMany.mockResolvedValue([]);

      await service.findAll({ projectId: 2, name: 'DEV' });

      expect(prisma.environment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { projectId: 2, name: 'DEV' } }),
      );
    });

    it('applies no filter when none is given', async () => {
      prisma.environment.findMany.mockResolvedValue([]);

      await service.findAll({});

      expect(prisma.environment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });
  });

  describe('findOne', () => {
    it('returns the environment', async () => {
      prisma.environment.findUnique.mockResolvedValue({ id: 3, name: 'DEV' });

      await expect(service.findOne(3)).resolves.toMatchObject({ id: 3 });
    });

    it('throws 404 when it does not exist', async () => {
      prisma.environment.findUnique.mockResolvedValue(null);

      await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('throws 404 and deletes nothing when it does not exist', async () => {
      prisma.environment.findUnique.mockResolvedValue(null);

      await expect(service.remove(99)).rejects.toThrow(NotFoundException);
      expect(prisma.environment.delete).not.toHaveBeenCalled();
    });

    it('deletes an existing environment', async () => {
      prisma.environment.findUnique.mockResolvedValue({ id: 3 });
      prisma.environment.delete.mockResolvedValue({});

      const result = await service.remove(3);

      expect(prisma.environment.delete).toHaveBeenCalledWith({ where: { id: 3 } });
      expect(result.message).toContain('3');
    });
  });
});