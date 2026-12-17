import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginationMeta } from '../common/utils/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AddMemberDto } from './dto/add-member.dto.js';
import { AssignProjectDto } from './dto/assign-project.dto.js';
import { CreateTeamDto } from './dto/create-team.dto.js';
import { QueryTeamsDto } from './dto/query-teams.dto.js';
import { UpdateTeamDto } from './dto/update-team.dto.js';

const withCounts = {
  _count: { select: { members: true, assignments: true } },
};

// Never expose passwordHash: only these user fields are returned.
const userSelect = { id: true, name: true, email: true, role: true };

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTeamDto) {
    try {
      return await this.prisma.team.create({
        data: dto,
        include: withCounts,
      });
    } catch (error) {
      throw this.mapUniqueError(error, 'A team with this name already exists');
    }
  }

  async findAll(query: QueryTeamsDto) {
    const { page, limit, search } = query;
    const where: Prisma.TeamWhereInput = search
      ? { name: { contains: search, mode: 'insensitive' } }
      : {};

    // One transaction: the page of results and the total count.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.team.findMany({
        where,
        include: withCounts,
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.team.count({ where }),
    ]);

    return { data, meta: paginationMeta(total, page, limit) };
  }

  async findOne(id: number) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        ...withCounts,
        members: {
          include: { user: { select: userSelect } },
          orderBy: { id: 'asc' },
        },
        assignments: {
          include: {
            project: { select: { id: true, name: true, status: true } },
          },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!team) throw new NotFoundException(`Team ${id} not found`);
    return team;
  }

  async update(id: number, dto: UpdateTeamDto) {
    await this.assertTeamExists(id);
    try {
      return await this.prisma.team.update({
        where: { id },
        data: dto,
        include: withCounts,
      });
    } catch (error) {
      throw this.mapUniqueError(error, 'A team with this name already exists');
    }
  }

  async remove(id: number) {
    await this.assertTeamExists(id);
    // Cascade in schema.prisma also deletes its memberships and assignments.
    await this.prisma.team.delete({ where: { id } });
    return { message: `Team ${id} deleted` };
  }

  // ---------- members ----------

  async addMember(teamId: number, dto: AddMemberDto) {
    await this.assertTeamExists(teamId);
    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException(`User ${dto.userId} not found`);

    try {
      return await this.prisma.teamMember.create({
        data: {
          teamId,
          userId: dto.userId,
          roleInTeam: dto.roleInTeam, // undefined -> Prisma default ("member")
        },
        include: { user: { select: userSelect } },
      });
    } catch (error) {
      throw this.mapUniqueError(error, 'This user is already in the team');
    }
  }

  async removeMember(teamId: number, userId: number) {
    const membership = await this.prisma.teamMember.findUnique({
      where: { userId_teamId: { userId, teamId } },
      select: { id: true },
    });
    if (!membership) {
      throw new NotFoundException(`User ${userId} is not in team ${teamId}`);
    }
    await this.prisma.teamMember.delete({ where: { id: membership.id } });
    return { message: `User ${userId} removed from team ${teamId}` };
  }

  // ---------- project assignments ----------

  async assignProject(teamId: number, dto: AssignProjectDto) {
    await this.assertTeamExists(teamId);
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
      select: { id: true },
    });
    if (!project) {
      throw new NotFoundException(`Project ${dto.projectId} not found`);
    }

    try {
      return await this.prisma.projectAssignment.create({
        data: { teamId, projectId: dto.projectId },
        include: {
          project: { select: { id: true, name: true, status: true } },
        },
      });
    } catch (error) {
      throw this.mapUniqueError(
        error,
        'This project is already assigned to the team',
      );
    }
  }

  async unassignProject(teamId: number, projectId: number) {
    const assignment = await this.prisma.projectAssignment.findUnique({
      where: { projectId_teamId: { projectId, teamId } },
      select: { id: true },
    });
    if (!assignment) {
      throw new NotFoundException(
        `Project ${projectId} is not assigned to team ${teamId}`,
      );
    }
    await this.prisma.projectAssignment.delete({
      where: { id: assignment.id },
    });
    return { message: `Project ${projectId} unassigned from team ${teamId}` };
  }

  // ---------- helpers ----------

  private async assertTeamExists(id: number) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!team) throw new NotFoundException(`Team ${id} not found`);
  }

  // P2002 = unique constraint violation.
  private mapUniqueError(error: unknown, message: string): unknown {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return new ConflictException(message);
    }
    return error;
  }
}