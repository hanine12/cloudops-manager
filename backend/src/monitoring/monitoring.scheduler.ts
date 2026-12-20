import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { MonitoringService } from './monitoring.service.js';

const SAMPLE_EVERY_MS = 10_000;
const PURGE_EVERY_MS = 60 * 60 * 1000;

@Injectable()
export class MonitoringScheduler {
  private readonly logger = new Logger(MonitoringScheduler.name);
  private sampling = false;

  constructor(private readonly monitoring: MonitoringService) {}

  // Simulated CPU and RAM samples for every ONLINE server, every 10 seconds.
  // Set METRICS_SIMULATION=false to turn it off (tests, real agents).
  @Interval(SAMPLE_EVERY_MS)
  async sample() {
    // Skip a round if the previous one is still running.
    if (process.env.METRICS_SIMULATION === 'false' || this.sampling) return;
    this.sampling = true;
    try {
      await this.monitoring.simulateOnce();
    } catch (error) {
      this.logger.error(
        'Metric simulation failed',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.sampling = false;
    }
  }

  // Every hour: delete samples older than the retention period.
  @Interval(PURGE_EVERY_MS)
  async purge() {
    try {
      const removed = await this.monitoring.purgeOld();
      if (removed > 0) this.logger.log(`Purged ${removed} old metric rows`);
    } catch (error) {
      this.logger.error(
        'Metric purge failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}