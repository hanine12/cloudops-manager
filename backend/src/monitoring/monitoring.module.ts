import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module.js';
import { MonitoringController } from './monitoring.controller.js';
import { MonitoringScheduler } from './monitoring.scheduler.js';
import { MonitoringService } from './monitoring.service.js';

@Module({
  imports: [AlertsModule],
  controllers: [MonitoringController],
  providers: [MonitoringService, MonitoringScheduler],
  exports: [MonitoringService],
})
export class MonitoringModule {}