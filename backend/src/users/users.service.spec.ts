import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  const prisma = {
    user: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };

  let service: UsersService;

  const uniqueError = () =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });

  beforeEach(() => {
    vi.resetAllMocks();
    service = new UsersService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    const dto = {
      email: 'sara@cloudops.com',
      name: 'Sara',
      password: 'StrongPass123',
    };

    it('stores a bcrypt hash, not the plain password', async () => {
      prisma.user.create.mockResolvedValue({ id: 1 });

      await service.create(dto);

      const { data } = prisma.user.create.mock.calls[0][0];
      expect(data.password).toBeUndefined();
      expect(data.passwordHash).not.toBe(dto.password);
      expect(await bcrypt.compare(dto.password, data.passwordHash)).toBe(true);
    });

    it('does not request the password hash in its result', async () => {
      prisma.user.create.mockResolvedValue({ id: 1 });

      await service.create(dto);

      const { select } = prisma.user.create.mock.calls[0][0];
      expect(select).not.toHaveProperty('passwordHash');
    });

    it('passes through the selected role', async () => {
      prisma.user.create.mockResolvedValue({ id: 1 });

      await service.create({ ...dto, role: 'DEVOPS' });

      const { data } = prisma.user.create.mock.calls[0][0];
      expect(data.role).toBe('DEVOPS');
    });

    it('maps a duplicate email to a conflict', async () => {
      prisma.user.create.mockRejectedValue(uniqueError());

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
    });

    it('does not hide unexpected errors', async () => {
      prisma.user.create.mockRejectedValue(new Error('db down'));

      await expect(service.create(dto)).rejects.toThrow('db down');
    });
  });

  describe('findAll', () => {
    it('lists users using only safe fields', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 1 }]);

      const result = await service.findAll();

      expect(result).toEqual([{ id: 1 }]);
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
        },
        orderBy: { id: 'asc' },
      });
    });
  });

  describe('findOptions', () => {
    it('returns only picker fields, sorted by name', async () => {
      prisma.user.findMany.mockResolvedValue([]);

      await service.findOptions();

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: 'asc' },
      });
    });
  });

  describe('findOne', () => {
    it('returns the user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 2, name: 'Sara' });

      await expect(service.findOne(2)).resolves.toMatchObject({ id: 2 });
    });

    it('throws 404 when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('throws 404 and does not update a missing user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.update(99, { name: 'New' })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('does not change the password when none is provided', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1 });
      prisma.user.update.mockResolvedValue({ id: 1, name: 'New' });

      await service.update(1, { name: 'New' });

      const { data } = prisma.user.update.mock.calls[0][0];
      expect(data).toEqual({ name: 'New' });
    });

    it('hashes a new password before saving it', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1 });
      prisma.user.update.mockResolvedValue({ id: 1 });

      await service.update(1, { password: 'NewPass12345' });

      const { data } = prisma.user.update.mock.calls[0][0];
      expect(data.password).toBeUndefined();
      expect(await bcrypt.compare('NewPass12345', data.passwordHash)).toBe(true);
    });

    it('maps a duplicate email to a conflict', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1 });
      prisma.user.update.mockRejectedValue(uniqueError());

      await expect(
        service.update(1, { email: 'taken@cloudops.com' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove', () => {
    it('throws 404 and does not delete a missing user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.remove(99)).rejects.toThrow(NotFoundException);
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('deletes an existing user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 4 });
      prisma.user.delete.mockResolvedValue({});

      await service.remove(4);

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 4 } });
    });
  });
});
