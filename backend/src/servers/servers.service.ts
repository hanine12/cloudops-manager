import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateServerDto } from './dto/create-server.dto.js';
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

  findAll() {
    return this.prisma.server.findMany({
      include: withRelations,
      orderBy: { id: 'asc' },
    });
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