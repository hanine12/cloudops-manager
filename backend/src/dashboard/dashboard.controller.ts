import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service.js';
import { QueryDashboardDto } from './dto/query-dashboard.dto.js';

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  // No @Roles: any logged-in user (Viewer included) can read.
  @ApiOperation({
    summary: 'Counters, open alerts, usage, history and availability',
  })
  @Get('summary')
  summary(@Query() query: QueryDashboardDto) {
    return this.dashboardService.summary(query);
  }
}