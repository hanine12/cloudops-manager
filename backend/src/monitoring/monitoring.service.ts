import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SampleLite } from '../alerts/alerts.logic.js';
import { AlertsService } from '../alerts/alerts.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMetricDto } from './dto/create-metric.dto.js';
import { QueryMetricsDto } from './dto/query-metrics.dto.js';
import { QueryUptimeDto } from './dto/query-uptime.dto.js';
import {
  RETENTION_HOURS,
  availabilityPercent,
  bucketSecondsFor,
  downsample,
  minutesBetween,
} from './monitoring.utils.js';
import { nextSample, type Sample } from './simulation.js';

export interface AvailabilityRow {
  serverId: number;
  upMinutes: number;
  firstSample: Date;
  lastSample: Date;
}

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger(MonitoringService.name);

  // Last simulated values per server, so the curves are continuous.
  private readonly simulated = new Map<number, Sample>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertsService,
  ) {}

  // ---------- reading ----------

  async getMetrics(serverId: number, query: QueryMetricsDto) {
    await this.assertServer(serverId);

    const since = new Date(Date.now() - query.minutes * 60_000);
    const rows = await this.prisma.metric.findMany({
      where: { serverId, timestamp: { gte: since } },
      select: { timestamp: true, cpuUsage: true, ramUsage: true },
      orderBy: { timestamp: 'asc' },
    });

    const bucketSeconds = bucketSecondsFor(query.minutes);
    const last = rows.length > 0 ? rows[rows.length - 1] : null;

    return {
      serverId,
      minutes: query.minutes,
      bucketSeconds,
      points: downsample(rows, bucketSeconds),
      // The most recent raw sample (not averaged).
      latest: last
        ? {
            timestamp: last.timestamp.toISOString(),
            cpu: last.cpuUsage,
            ram: last.ramUsage,
          }
        : null,
    };
  }

  async getUptime(serverId: number, query: QueryUptimeDto) {
    const server = await this.assertServer(serverId);

    const since = new Date(Date.now() - query.hours * 3_600_000);
    const row = (await this.getAvailabilityRows(since, serverId)).get(serverId);

    const base = { serverId, hours: query.hours, status: server.status };
    if (!row) {
      // No sample in the window: "no data" is not the same thing as "0% available".
      return {
        ...base,
        availability: null,
        upMinutes: 0,
        totalMinutes: 0,
        firstSampleAt: null,
        lastSampleAt: null,
      };
    }

    // Measured from the first sample of the window, so a server monitored for
    // 10 minutes is judged over 10 minutes and not over 24 hours.
    const totalMinutes = minutesBetween(row.firstSample, new Date());
    return {
      ...base,
      availability: availabilityPercent(row.upMinutes, totalMinutes),
      upMinutes: row.upMinutes,
      totalMinutes,
      firstSampleAt: row.firstSample.toISOString(),
      lastSampleAt: row.lastSample.toISOString(),
    };
  }

  // Per server: distinct minutes with at least one sample, and the first and
  // last sample of the window. Public so the dashboard can reuse it.
  async getAvailabilityRows(since: Date, serverId?: number) {
    const filter =
      serverId === undefined
        ? Prisma.empty
        : Prisma.sql`AND "serverId" = ${serverId}`;

    const rows = await this.prisma.$queryRaw<AvailabilityRow[]>`
      SELECT "serverId",
             COUNT(DISTINCT date_trunc('minute', "timestamp"))::int AS "upMinutes",
             MIN("timestamp") AS "firstSample",
             MAX("timestamp") AS "lastSample"
      FROM "Metric"
      WHERE "timestamp" >= ${since} ${filter}
      GROUP BY "serverId"`;

    return new Map(rows.map((row) => [row.serverId, row]));
  }

  // ---------- writing ----------

  // A sample pushed by hand (or later by a real agent).
  async record(serverId: number, dto: CreateMetricDto) {
    await this.assertServer(serverId);
    const metric = await this.prisma.metric.create({
      data: {
        serverId,
        cpuUsage: dto.cpuUsage,
        ramUsage: dto.ramUsage,
      },
    });
    await this.checkAlerts([
      { serverId, cpu: dto.cpuUsage, ram: dto.ramUsage },
    ]);
    return metric;
  }

  // One simulation round: a new sample for every ONLINE server.
  // OFFLINE and MAINTENANCE servers report nothing, which is what makes
  // the availability figure drop.
  async simulateOnce(): Promise<number> {
    const servers = await this.prisma.server.findMany({
      where: { status: 'ONLINE' },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
    });

    // Forget servers that were deleted or are no longer online.
    const online = new Set(servers.map((server) => server.id));
    for (const id of this.simulated.keys()) {
      if (!online.has(id)) this.simulated.delete(id);
    }

    if (servers.length === 0) return 0;

    const data = servers.map((server) => {
      const sample = nextSample(server.id, this.simulated.get(server.id));
      this.simulated.set(server.id, sample);
      return { serverId: server.id, cpuUsage: sample.cpu, ramUsage: sample.ram };
    });

    await this.prisma.metric.createMany({ data });

    // The alert check runs right after the samples are saved.
    await this.checkAlerts(
      data.map((d) => ({
        serverId: d.serverId,
        cpu: d.cpuUsage,
        ram: d.ramUsage,
      })),
    );
    return data.length;
  }

  // Deletes samples older than the retention period.
  async purgeOld(): Promise<number> {
    const cutoff = new Date(Date.now() - RETENTION_HOURS * 3_600_000);
    const { count } = await this.prisma.metric.deleteMany({
      where: { timestamp: { lt: cutoff } },
    });
    return count;
  }

  // ---------- helpers ----------

  // A failing alert check must never lose or block a sample that is already saved.
  private async checkAlerts(samples: SampleLite[]) {
    try {
      await this.alerts.evaluate(samples);
    } catch (error) {
      this.logger.error(
        'Alert evaluation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async assertServer(id: number) {
    const server = await this.prisma.server.findUnique({
      where: { id },
      select: { id: true, name: true, status: true },
    });
    if (!server) throw new NotFoundException(`Server ${id} not found`);
    return server;
  }
}