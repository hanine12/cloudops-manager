import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TeamsService } from './teams.service.js';

describe('TeamsService', () => {
  // Fake Prisma: no database, each test sets what it returns.
  const prisma = {
    team: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    user: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    teamMember: { create: vi.fn(), findUnique: vi.fn(), delete: vi.fn() },
    projectAssignment: { create: vi.fn(), findUnique: vi.fn(), delete: vi.fn() },
    $transaction: vi.fn(),
  };

  let service: TeamsService;

  // What Prisma throws when a unique constraint is violated.
  const uniqueError = () =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });

  beforeEach(() => {
    vi.resetAllMocks();
    service = new TeamsService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    it('creates a team', async () => {
      prisma.team.create.mockResolvedValue({ id: 1, name: 'Platform' });

      await expect(service.create({ name: 'Platform' })).resolves.toMatchObject({
        id: 1,
      });
    });

    it('turns a duplicate name into a 409', async () => {
      prisma.team.create.mockRejectedValue(uniqueError());

      await expect(service.create({ name: 'Platform' })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findAll', () => {
    it('returns the page with its pagination meta', async () => {
      prisma.$transaction.mockResolvedValue([[{ id: 1 }], 12]);

      const result = await service.findAll({ page: 1, limit: 5 });

      expect(result.meta).toEqual({ total: 12, page: 1, limit: 5, totalPages: 3 });
      expect(prisma.team.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 5 }),
      );
    });

    it('searches by name, ignoring case', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, limit: 10, search: 'ops' });

      expect(prisma.team.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { name: { contains: 'ops', mode: 'insensitive' } },
        }),
      );
    });
  });

  describe('findOne', () => {
    it('returns the team', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1, name: 'Platform' });

      await expect(service.findOne(1)).resolves.toMatchObject({ id: 1 });
    });

    it('throws 404 when it does not exist', async () => {
      prisma.team.findUnique.mockResolvedValue(null);

      await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('throws 404 when the team does not exist', async () => {
      prisma.team.findUnique.mockResolvedValue(null);

      await expect(service.update(99, { name: 'New' })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.team.update).not.toHaveBeenCalled();
    });

    it('turns renaming to an existing name into a 409', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1 });
      prisma.team.update.mockRejectedValue(uniqueError());

      await expect(service.update(1, { name: 'Taken' })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('throws 404 and deletes nothing when the team does not exist', async () => {
      prisma.team.findUnique.mockResolvedValue(null);

      await expect(service.remove(99)).rejects.toThrow(NotFoundException);
      expect(prisma.team.delete).not.toHaveBeenCalled();
    });

    it('deletes an existing team', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1 });
      prisma.team.delete.mockResolvedValue({});

      await service.remove(1);

      expect(prisma.team.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });
  });

  describe('addMember', () => {
    it('rejects an unknown team without looking at the user', async () => {
      prisma.team.findUnique.mockResolvedValue(null);

      await expect(service.addMember(1, { userId: 2 })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects an unknown user', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1 });
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.addMember(1, { userId: 2 })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.teamMember.create).not.toHaveBeenCalled();
    });

    it('turns a user already in the team into a 409', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1 });
      prisma.user.findUnique.mockResolvedValue({ id: 2 });
      prisma.teamMember.create.mockRejectedValue(uniqueError());

      await expect(service.addMember(1, { userId: 2 })).rejects.toThrow(
        ConflictException,
      );
    });

    it('adds the member with the given role in the team', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1 });
      prisma.user.findUnique.mockResolvedValue({ id: 2 });
      prisma.teamMember.create.mockResolvedValue({ id: 7 });

      await service.addMember(1, { userId: 2, roleInTeam: 'lead' });

      expect(prisma.teamMember.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { teamId: 1, userId: 2, roleInTeam: 'lead' },
        }),
      );
    });
  });

  describe('removeMember', () => {
    it('throws 404 when the user is not in the team', async () => {
      prisma.teamMember.findUnique.mockResolvedValue(null);

      await expect(service.removeMember(1, 2)).rejects.toThrow(NotFoundException);
      expect(prisma.teamMember.delete).not.toHaveBeenCalled();
    });

    it('removes only the membership', async () => {
      prisma.teamMember.findUnique.mockResolvedValue({ id: 7 });
      prisma.teamMember.delete.mockResolvedValue({});

      await service.removeMember(1, 2);

      expect(prisma.teamMember.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_teamId: { userId: 2, teamId: 1 } },
        }),
      );
      expect(prisma.teamMember.delete).toHaveBeenCalledWith({ where: { id: 7 } });
    });
  });

  describe('assignProject', () => {
    it('rejects an unknown project', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1 });
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(service.assignProject(1, { projectId: 5 })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.projectAssignment.create).not.toHaveBeenCalled();
    });

    it('turns a project already assigned into a 409', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1 });
      prisma.project.findUnique.mockResolvedValue({ id: 5 });
      prisma.projectAssignment.create.mockRejectedValue(uniqueError());

      await expect(service.assignProject(1, { projectId: 5 })).rejects.toThrow(
        ConflictException,
      );
    });

    it('assigns the project to the team', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 1 });
      prisma.project.findUnique.mockResolvedValue({ id: 5 });
      prisma.projectAssignment.create.mockResolvedValue({ id: 3 });

      await service.assignProject(1, { projectId: 5 });

      expect(prisma.projectAssignment.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: { teamId: 1, projectId: 5 } }),
      );
    });
  });

  describe('unassignProject', () => {
    it('throws 404 when the project is not assigned', async () => {
      prisma.projectAssignment.findUnique.mockResolvedValue(null);

      await expect(service.unassignProject(1, 5)).rejects.toThrow(NotFoundException);
      expect(prisma.projectAssignment.delete).not.toHaveBeenCalled();
    });

    it('removes only the assignment', async () => {
      prisma.projectAssignment.findUnique.mockResolvedValue({ id: 3 });
      prisma.projectAssignment.delete.mockResolvedValue({});

      await service.unassignProject(1, 5);

      expect(prisma.projectAssignment.delete).toHaveBeenCalledWith({
        where: { id: 3 },
      });
    });
  });
});