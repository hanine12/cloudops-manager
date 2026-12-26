import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator.js';
import { AlertsService } from './alerts.service.js';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto.js';
import { QueryAlertRulesDto } from './dto/query-alert-rules.dto.js';
import { QueryAlertsDto } from './dto/query-alerts.dto.js';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto.js';

@ApiTags('alerts')
@ApiBearerAuth()
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  // ---------- rules (declared before ":id" so "rules" is not read as an id) ----------

  // No @Roles on reads: any logged-in user (Viewer included) can read.
  @ApiOperation({ summary: 'List alert rules (thresholds)' })
  @Get('rules')
  findRules(@Query() query: QueryAlertRulesDto) {
    return this.alertsService.findRules(query);
  }

  @ApiOperation({ summary: 'Get one alert rule' })
  @Get('rules/:id')
  findRule(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.findRule(id);
  }

  @ApiOperation({ summary: 'Create an alert rule' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Post('rules')
  createRule(@Body() dto: CreateAlertRuleDto) {
    return this.alertsService.createRule(dto);
  }

  @ApiOperation({ summary: 'Update an alert rule' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Patch('rules/:id')
  updateRule(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAlertRuleDto,
  ) {
    return this.alertsService.updateRule(id, dto);
  }

  @ApiOperation({ summary: 'Delete a rule and the incidents it opened' })
  @Roles(Role.ADMIN)
  @Delete('rules/:id')
  removeRule(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.removeRule(id);
  }

  // ---------- incidents ----------

  @ApiOperation({ summary: 'Incident history, newest first' })
  @Get()
  findAlerts(@Query() query: QueryAlertsDto) {
    return this.alertsService.findAlerts(query);
  }

  @ApiOperation({ summary: 'Get one incident' })
  @Get(':id')
  findAlert(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.findAlert(id);
  }

  @ApiOperation({ summary: 'Mark an open incident as resolved' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Patch(':id/resolve')
  resolve(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.resolve(id);
  }
}