import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { RETENTION_HOURS } from '../../monitoring/monitoring.utils.js';

export class QueryDashboardDto {
  @ApiPropertyOptional({ description: 'Show only the data of this project' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  projectId?: number;

  @ApiPropertyOptional({
    default: 24,
    minimum: 1,
    maximum: RETENTION_HOURS,
    description: 'Window of the usage chart and of the availability, in hours',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(RETENTION_HOURS)
  hours: number = 24;
}