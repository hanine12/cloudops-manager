import { Module } from '@nestjs/common';
import { MonitoringModule } from '../monitoring/monitoring.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  imports: [MonitoringModule], // reuses the availability query
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}