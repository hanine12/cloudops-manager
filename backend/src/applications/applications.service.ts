import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginationMeta } from '../common/utils/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { QueryApplicationsDto } from './dto/query-applications.dto.js';
import { UpdateApplicationDto } from './dto/update-application.dto.js';

// Every application comes with its server (and project) and its environment.
const withRelations = {
  server: {
    select: {
      id: true,
      name: true,
      project: { select: { id: true, name: true } },
    },
  },
  environment: { select: { id: true, name: true } },
};

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateApplicationDto) {
    await this.assertConsistent(dto.serverId, dto.environmentId);
    return this.prisma.application.create({
      data: dto,
      include: withRelations,
    });
  }

  async findAll(query: QueryApplicationsDto) {
    const { page, limit, search, status, serverId, environmentId, projectId } =
      query;

    const where: Prisma.ApplicationWhereInput = {
      ...(status ? { status } : {}),
      ...(serverId !== undefined ? { serverId } : {}),
      ...(environmentId !== undefined ? { environmentId } : {}),
      ...(projectId !== undefined ? { server: { projectId } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { version: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    // One transaction: the page of results and the total count.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        include: withRelations,
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.application.count({ where }),
    ]);

    return { data, meta: paginationMeta(total, page, limit) };
  }

  async findOne(id: number) {
    const application = await this.prisma.application.findUnique({
      where: { id },
      include: withRelations,
    });
    if (!application) {
      throw new NotFoundException(`Application ${id} not found`);
    }
    return application;
  }

  async update(id: number, dto: UpdateApplicationDto) {
    const current = await this.findOne(id); // 404 if it does not exist

    // Re-check the project rule only when the server or environment changes.
    const serverId = dto.serverId ?? current.serverId;
    const environmentId = dto.environmentId ?? current.environmentId;
    if (
      serverId !== current.serverId ||
      environmentId !== current.environmentId
    ) {
      await this.assertConsistent(serverId, environmentId);
    }

    return this.prisma.application.update({
      where: { id },
      data: dto,
      include: withRelations,
    });
  }

  async remove(id: number) {
    await this.findOne(id); // 404 if it does not exist
    await this.prisma.application.delete({ where: { id } });
    return { message: `Application ${id} deleted` };
  }

  // Both must exist, and the environment must belong to the server's project.
  private async assertConsistent(serverId: number, environmentId: number) {
    const [server, environment] = await Promise.all([
      this.prisma.server.findUnique({
        where: { id: serverId },
        select: { id: true, projectId: true },
      }),
      this.prisma.environment.findUnique({
        where: { id: environmentId },
        select: { id: true, projectId: true },
      }),
    ]);

    if (!server) throw new NotFoundException(`Server ${serverId} not found`);
    if (!environment) {
      throw new NotFoundException(`Environment ${environmentId} not found`);
    }
    if (server.projectId !== environment.projectId) {
      throw new BadRequestException(
        'The environment and the server must belong to the same project',
      );
    }
  }
}