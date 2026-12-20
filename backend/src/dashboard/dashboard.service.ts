import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  availabilityPercent,
  bucketSecondsFor,
  minutesBetween,
  round1,
} from '../monitoring/monitoring.utils.js';
import { MonitoringService } from '../monitoring/monitoring.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { averageOf, sumOf, tally } from './dashboard.utils.js';
import { QueryDashboardDto } from './dto/query-dashboard.dto.js';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly monitoring: MonitoringService,
  ) {}

  async summary(query: QueryDashboardDto) {
    const { projectId, hours } = query;

    if (projectId !== undefined) {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { id: true },
      });
      if (!project) throw new NotFoundException(`Project ${projectId} not found`);
    }

    const now = new Date();
    const since = new Date(now.getTime() - hours * 3_600_000);
    const recentSince = new Date(now.getTime() - 5 * 60_000);
    const bucketSeconds = bucketSecondsFor(hours * 60, 96);

    // The same optional project filter, written for each table.
    const projectWhere: Prisma.ProjectWhereInput =
      projectId !== undefined ? { id: projectId } : {};
    const serverWhere: Prisma.ServerWhereInput =
      projectId !== undefined ? { projectId } : {};
    const viaServer: { server?: { projectId: number } } =
      projectId !== undefined ? { server: { projectId } } : {};

    const [
      projectRows,
      serverRows,
      appRows,
      alertRows,
      recentAlerts,
      usage,
      history,
      servers,
      availabilityRows,
    ] = await Promise.all([
      this.prisma.project.groupBy({
        by: ['status'],
        where: projectWhere,
        _count: { _all: true },
      }),
      this.prisma.server.groupBy({
        by: ['status'],
        where: serverWhere,
        _count: { _all: true },
      }),
      this.prisma.application.groupBy({
        by: ['status'],
        where: viaServer,
        _count: { _all: true },
      }),
      this.prisma.alert.groupBy({
        by: ['severity'],
        where: { status: 'OPEN', ...viaServer },
        _count: { _all: true },
      }),
      this.prisma.alert.findMany({
        where: viaServer,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
        select: {
          id: true,
          severity: true,
          status: true,
          message: true,
          createdAt: true,
          server: { select: { id: true, name: true } },
        },
      }),
      this.prisma.metric.aggregate({
        where: { timestamp: { gte: recentSince }, ...viaServer },
        _avg: { cpuUsage: true, ramUsage: true },
      }),
      this.usageHistory(since, bucketSeconds, projectId),
      this.prisma.server.findMany({
        where: serverWhere,
        select: { id: true, name: true, status: true },
        orderBy: { id: 'asc' },
      }),
      this.monitoring.getAvailabilityRows(since),
    ]);

    const projects = tally(
      projectRows.map((row) => ({ key: row.status, n: row._count._all })),
      ['ACTIVE', 'ARCHIVED'] as const,
    );
    const serverCounts = tally(
      serverRows.map((row) => ({ key: row.status, n: row._count._all })),
      ['ONLINE', 'OFFLINE', 'MAINTENANCE'] as const,
    );
    const applications = tally(
      appRows.map((row) => ({ key: row.status, n: row._count._all })),
      ['RUNNING', 'STOPPED', 'FAILED'] as const,
    );
    const bySeverity = tally(
      alertRows.map((row) => ({ key: row.severity, n: row._count._all })),
      ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const,
    );

    // Availability per server, measured like GET /monitoring/servers/:id/uptime.
    const perServer = servers.map((server) => {
      const row = availabilityRows.get(server.id);
      return {
        serverId: server.id,
        name: server.name,
        status: server.status,
        availability: row
          ? availabilityPercent(row.upMinutes, minutesBetween(row.firstSample, now))
          : null,
      };
    });
    const measured = perServer.flatMap((server) =>
      server.availability === null ? [] : [server.availability],
    );

    return {
      generatedAt: now.toISOString(),
      filters: { projectId: projectId ?? null, hours },
      counts: {
        projects: {
          total: sumOf(Object.values(projects)),
          active: projects.ACTIVE,
          archived: projects.ARCHIVED,
        },
        servers: {
          total: sumOf(Object.values(serverCounts)),
          online: serverCounts.ONLINE,
          offline: serverCounts.OFFLINE,
          maintenance: serverCounts.MAINTENANCE,
        },
        applications: {
          total: sumOf(Object.values(applications)),
          running: applications.RUNNING,
          stopped: applications.STOPPED,
          failed: applications.FAILED,
        },
      },
      alerts: {
        open: sumOf(Object.values(bySeverity)),
        bySeverity,
        recent: recentAlerts,
      },
      // Average of the last 5 minutes across the servers (null: no data).
      usage: {
        windowMinutes: 5,
        cpu: usage._avg.cpuUsage === null ? null : round1(usage._avg.cpuUsage),
        ram: usage._avg.ramUsage === null ? null : round1(usage._avg.ramUsage),
      },
      history: { bucketSeconds, points: history },
      availability: {
        average: averageOf(measured),
        // The 10 servers with the lowest availability first, "no data" last.
        servers: [...perServer]
          .sort((a, b) => (a.availability ?? 101) - (b.availability ?? 101))
          .slice(0, 10),
      },
    };
  }

  // Average CPU and RAM of all servers per time bucket, aggregated by the
  // database so that a day of samples never travels to Node.
  private async usageHistory(
    since: Date,
    bucketSeconds: number,
    projectId?: number,
  ) {
    const filter =
      projectId === undefined
        ? Prisma.empty
        : Prisma.sql`AND s."projectId" = ${projectId}`;

    const rows = await this.prisma.$queryRaw<
      { bucket: Date; cpu: number; ram: number }[]
    >`
      SELECT to_timestamp(
               floor(extract(epoch FROM m."timestamp") / ${bucketSeconds}::int)
               * ${bucketSeconds}::int
             ) AS "bucket",
             AVG(m."cpuUsage") AS "cpu",
             AVG(m."ramUsage") AS "ram"
      FROM "Metric" m
      JOIN "Server" s ON s."id" = m."serverId"
      WHERE m."timestamp" >= ${since} ${filter}
      GROUP BY 1
      ORDER BY 1`;

    return rows.map((row) => ({
      timestamp: row.bucket.toISOString(),
      cpu: round1(Number(row.cpu)),
      ram: round1(Number(row.ram)),
    }));
  }
}