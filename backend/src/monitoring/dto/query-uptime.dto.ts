import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { RETENTION_HOURS } from '../monitoring.utils.js';

export class QueryUptimeDto {
  @ApiPropertyOptional({
    default: 24,
    minimum: 1,
    maximum: RETENTION_HOURS,
    description: 'Size of the time window, in hours, ending now',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(RETENTION_HOURS)
  hours: number = 24;
}