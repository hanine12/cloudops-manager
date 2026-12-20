import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type MetricType, type Severity } from '@prisma/client';
import { paginationMeta } from '../common/utils/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  breachedAlerts,
  type NewAlert,
  type RuleLite,
  type SampleLite,
} from './alerts.logic.js';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto.js';
import { QueryAlertRulesDto } from './dto/query-alert-rules.dto.js';
import { QueryAlertsDto } from './dto/query-alerts.dto.js';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto.js';

const ruleRelations = {
  server: { select: { id: true, name: true } },
  _count: { select: { alerts: true } },
};

const alertRelations = {
  server: { select: { id: true, name: true } },
  rule: { select: { id: true, metric: true, threshold: true } },
};

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- rules ----------

  async createRule(dto: CreateAlertRuleDto) {
    await this.assertServerExists(dto.serverId);
    await this.assertNoDuplicate(
      dto.serverId,
      dto.metric,
      dto.threshold,
      dto.severity,
    );
    return this.prisma.alertRule.create({
      data: dto,
      include: ruleRelations,
    });
  }

  async findRules(query: QueryAlertRulesDto) {
    const { page, limit, search, serverId, metric, severity } = query;

    const where: Prisma.AlertRuleWhereInput = {
      ...(serverId !== undefined ? { serverId } : {}),
      ...(metric ? { metric } : {}),
      ...(severity ? { severity } : {}),
      ...(search
        ? { server: { name: { contains: search, mode: 'insensitive' } } }
        : {}),
    };

    // One transaction: the page of results and the total count.
    const [data, total] = await this.prisma.$transaction([
      this.prisma.alertRule.findMany({
        where,
        include: ruleRelations,
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.alertRule.count({ where }),
    ]);

    return { data, meta: paginationMeta(total, page, limit) };
  }

  async findRule(id: number) {
    const rule = await this.prisma.alertRule.findUnique({
      where: { id },
      include: ruleRelations,
    });
    if (!rule) throw new NotFoundException(`Alert rule ${id} not found`);
    return rule;
  }

  async updateRule(id: number, dto: UpdateAlertRuleDto) {
    const current = await this.findRule(id); // 404 if it does not exist
    await this.assertNoDuplicate(
      current.serverId,
      dto.metric ?? current.metric,
      dto.threshold ?? current.threshold,
      dto.severity ?? current.severity,
      id,
    );
    return this.prisma.alertRule.update({
      where: { id },
      data: dto,
      include: ruleRelations,
    });
  }

  async removeRule(id: number) {
    await this.findRule(id); // 404 if it does not exist
    // Cascade in schema.prisma also deletes the incidents of this rule.
    await this.prisma.alertRule.delete({ where: { id } });
    return { message: `Alert rule ${id} deleted` };
  }

  // ---------- incidents ----------

  async findAlerts(query: QueryAlertsDto) {
    const { page, limit, search, status, severity, serverId } = query;

    const where: Prisma.AlertWhereInput = {
      ...(status ? { status } : {}),
      ...(severity ? { severity } : {}),
      ...(serverId !== undefined ? { serverId } : {}),
      ...(search ? { message: { contains: search, mode: 'insensitive' } } : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.alert.findMany({
        where,
        include: alertRelations,
        // Newest incident first.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.alert.count({ where }),
    ]);

    return { data, meta: paginationMeta(total, page, limit) };
  }

  async findAlert(id: number) {
    const alert = await this.prisma.alert.findUnique({
      where: { id },
      include: alertRelations,
    });
    if (!alert) throw new NotFoundException(`Alert ${id} not found`);
    return alert;
  }

  async resolve(id: number) {
    // One atomic update: only an OPEN incident can be resolved, so two people
    // clicking at the same time cannot both succeed.
    const { count } = await this.prisma.alert.updateMany({
      where: { id, status: 'OPEN' },
      data: { status: 'RESOLVED', resolvedAt: new Date() },
    });

    if (count === 0) {
      const existing = await this.prisma.alert.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) throw new NotFoundException(`Alert ${id} not found`);
      throw new ConflictException(`Alert ${id} is already resolved`);
    }
    return this.findAlert(id);
  }

  // ---------- automatic check ----------

  // Called after every metric sample. Opens an incident for each rule that is
  // breached and has no OPEN incident yet. Returns how many were opened.
  async evaluate(samples: SampleLite[]): Promise<number> {
    if (samples.length === 0) return 0;

    const rules = await this.prisma.alertRule.findMany({
      where: { serverId: { in: samples.map((sample) => sample.serverId) } },
      include: { server: { select: { name: true } } },
    });
    if (rules.length === 0) return 0;

    const open = await this.prisma.alert.findMany({
      where: { status: 'OPEN', ruleId: { in: rules.map((rule) => rule.id) } },
      select: { ruleId: true },
    });
    const openRuleIds = new Set(open.map((alert) => alert.ruleId));

    const lite: RuleLite[] = rules.map((rule) => ({
      id: rule.id,
      serverId: rule.serverId,
      metric: rule.metric,
      threshold: rule.threshold,
      severity: rule.severity,
      serverName: rule.server.name,
    }));

    const toCreate: NewAlert[] = samples.flatMap((sample) =>
      breachedAlerts(lite, sample, openRuleIds),
    );
    if (toCreate.length > 0) {
      await this.prisma.alert.createMany({ data: toCreate });
    }
    return toCreate.length;
  }

  // ---------- helpers ----------

  private async assertServerExists(id: number) {
    const server = await this.prisma.server.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!server) throw new NotFoundException(`Server ${id} not found`);
  }

  // No database constraint covers this, so we check it here.
  private async assertNoDuplicate(
    serverId: number,
    metric: MetricType,
    threshold: number,
    severity: Severity,
    excludeId?: number,
  ) {
    const duplicate = await this.prisma.alertRule.findFirst({
      where: {
        serverId,
        metric,
        threshold,
        severity,
        ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException(
        'An identical rule already exists for this server',
      );
    }
  }
}