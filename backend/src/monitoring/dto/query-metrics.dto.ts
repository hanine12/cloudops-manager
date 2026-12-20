import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { RETENTION_HOURS } from '../monitoring.utils.js';

export class QueryMetricsDto {
  @ApiPropertyOptional({
    default: 60,
    minimum: 5,
    maximum: RETENTION_HOURS * 60,
    description: 'Size of the time window, in minutes, ending now',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(RETENTION_HOURS * 60)
  minutes: number = 60;
}