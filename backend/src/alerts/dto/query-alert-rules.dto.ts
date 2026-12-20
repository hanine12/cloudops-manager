import { ApiPropertyOptional } from '@nestjs/swagger';
import { MetricType, Severity } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

// "search" matches the server name.
export class QueryAlertRulesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Only rules of this server' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  serverId?: number;

  @ApiPropertyOptional({ enum: MetricType })
  @IsOptional()
  @IsEnum(MetricType)
  metric?: MetricType;

  @ApiPropertyOptional({ enum: Severity })
  @IsOptional()
  @IsEnum(Severity)
  severity?: Severity;
}