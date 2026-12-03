import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginationMeta } from '../common/utils/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { QueryProjectsDto } from './dto/query-projects.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

// Counts shown with every project (no extra queries from the client).
const withCounts = {
  _count: { select: { servers: true, environments: true } },
};

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateProjectDto) {
    return this.prisma.project.create({ data: dto, include: withCounts });
  }

  async findAll(query: QueryProjectsDto) {
    const { page, limit, search, status } = query;

    const where: Prisma.ProjectWhereInput = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    // One transaction: the page of results and the total count.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        include: withCounts,
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.project.count({ where }),
    ]);

    return { data, meta: paginationMeta(total, page, limit) };
  }

  async findOne(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: { ...withCounts, environments: true },
    });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return project;
  }

  async update(id: number, dto: UpdateProjectDto) {
    await this.findOne(id); // 404 if it does not exist
    return this.prisma.project.update({
      where: { id },
      data: dto,
      include: withCounts,
    });
  }

  async remove(id: number) {
    await this.findOne(id); // 404 if it does not exist
    // Cascade in schema.prisma also deletes its environments and servers.
    await this.prisma.project.delete({ where: { id } });
    return { message: `Project ${id} deleted` };
  }
}