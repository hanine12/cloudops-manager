import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { CreateEnvironmentDto } from './dto/create-environment.dto.js';
import type { QueryEnvironmentsDto } from './dto/query-environments.dto.js';

@Injectable()
export class EnvironmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEnvironmentDto) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
    });

    if (!project) {
      throw new NotFoundException(`Project ${dto.projectId} not found`);
    }

    try {
      return await this.prisma.environment.create({ data: dto });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Environment already exists for this project');
      }
      throw error;
    }
  }

  findAll(filters: QueryEnvironmentsDto) {
    return this.prisma.environment.findMany({
      where: {
        ...(filters.projectId !== undefined && { projectId: filters.projectId }),
        ...(filters.name !== undefined && { name: filters.name }),
      },
    });
  }

  async findOne(id: number) {
    const environment = await this.prisma.environment.findUnique({ where: { id } });
    if (!environment) {
      throw new NotFoundException(`Environment ${id} not found`);
    }
    return environment;
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prisma.environment.delete({ where: { id } });
    return { message: `Environment ${id} deleted successfully` };
  }
}