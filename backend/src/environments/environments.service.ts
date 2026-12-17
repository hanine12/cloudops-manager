import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateEnvironmentDto } from './dto/create-environment.dto.js';
import { QueryEnvironmentsDto } from './dto/query-environments.dto.js';

// Every environment comes with its project name and its application count.
const withRelations = {
  project: { select: { id: true, name: true } },
  _count: { select: { applications: true } },
};

@Injectable()
export class EnvironmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEnvironmentDto) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
      select: { id: true },
    });
    if (!project) {
      throw new NotFoundException(`Project ${dto.projectId} not found`);
    }

    try {
      return await this.prisma.environment.create({
        data: dto,
        include: withRelations,
      });
    } catch (error) {
      // P2002 = unique constraint: one environment per name and project.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Project ${dto.projectId} already has a ${dto.name} environment`,
        );
      }
      throw error;
    }
  }

  findAll(query: QueryEnvironmentsDto) {
    const { projectId, name } = query;
    return this.prisma.environment.findMany({
      where: {
        ...(projectId !== undefined ? { projectId } : {}),
        ...(name ? { name } : {}),
      },
      include: withRelations,
      orderBy: [{ projectId: 'asc' }, { id: 'asc' }],
    });
  }

  async findOne(id: number) {
    const environment = await this.prisma.environment.findUnique({
      where: { id },
      include: withRelations,
    });
    if (!environment) {
      throw new NotFoundException(`Environment ${id} not found`);
    }
    return environment;
  }

  async remove(id: number) {
    await this.findOne(id); // 404 if it does not exist
    // Cascade in schema.prisma also deletes the applications of this environment.
    await this.prisma.environment.delete({ where: { id } });
    return { message: `Environment ${id} deleted` };
  }
}