import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator.js';
import { CreateMetricDto } from './dto/create-metric.dto.js';
import { QueryMetricsDto } from './dto/query-metrics.dto.js';
import { QueryUptimeDto } from './dto/query-uptime.dto.js';
import { MonitoringService } from './monitoring.service.js';

@ApiTags('monitoring')
@ApiBearerAuth()
@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  // No @Roles on reads: any logged-in user (Viewer included) can read.
  @ApiOperation({ summary: 'CPU and RAM history of a server, ready for a chart' })
  @Get('servers/:id/metrics')
  getMetrics(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryMetricsDto,
  ) {
    return this.monitoringService.getMetrics(id, query);
  }

  @ApiOperation({ summary: 'Availability of a server over a time window' })
  @Get('servers/:id/uptime')
  getUptime(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryUptimeDto,
  ) {
    return this.monitoringService.getUptime(id, query);
  }

  @ApiOperation({ summary: 'Record a CPU and RAM sample by hand' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Post('servers/:id/metrics')
  record(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateMetricDto,
  ) {
    return this.monitoringService.record(id, dto);
  }
}