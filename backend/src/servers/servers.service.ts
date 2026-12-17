import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginationMeta } from '../common/utils/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateServerDto } from './dto/create-server.dto.js';
import { QueryServersDto } from './dto/query-servers.dto.js';
import { UpdateServerDto } from './dto/update-server.dto.js';

// Every server comes with its project name and its application count.
const withRelations = {
  project: { select: { id: true, name: true } },
  _count: { select: { applications: true } },
};

@Injectable()
export class ServersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateServerDto) {
    await this.assertProjectExists(dto.projectId);
    return this.prisma.server.create({ data: dto, include: withRelations });
  }

  async findAll(query: QueryServersDto) {
    const { page, limit, search, status, projectId, provider, region } = query;

    const where: Prisma.ServerWhereInput = {
      ...(status ? { status } : {}),
      ...(projectId !== undefined ? { projectId } : {}),
      ...(provider
        ? { provider: { equals: provider, mode: 'insensitive' } }
        : {}),
      ...(region ? { region: { equals: region, mode: 'insensitive' } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { ip: { contains: search } },
              { provider: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    // One transaction: the page of results and the total count.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.server.findMany({
        where,
        include: withRelations,
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.server.count({ where }),
    ]);

    return { data, meta: paginationMeta(total, page, limit) };
  }

  async findOne(id: number) {
    const server = await this.prisma.server.findUnique({
      where: { id },
      include: withRelations,
    });
    if (!server) throw new NotFoundException(`Server ${id} not found`);
    return server;
  }

  async update(id: number, dto: UpdateServerDto) {
    await this.findOne(id); // 404 if the server does not exist
    if (dto.projectId !== undefined) {
      await this.assertProjectExists(dto.projectId);
    }
    return this.prisma.server.update({
      where: { id },
      data: dto,
      include: withRelations,
    });
  }

  async remove(id: number) {
    await this.findOne(id); // 404 if the server does not exist
    // Cascade in schema.prisma also deletes its applications, metrics and alerts.
    await this.prisma.server.delete({ where: { id } });
    return { message: `Server ${id} deleted` };
  }

  private async assertProjectExists(projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      throw new NotFoundException(`Project ${projectId} not found`);
    }
  }
}