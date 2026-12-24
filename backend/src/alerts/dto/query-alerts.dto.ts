import { ApiPropertyOptional } from '@nestjs/swagger';
import { AlertStatus, Severity } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

// "search" matches the incident message.
export class QueryAlertsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: AlertStatus })
  @IsOptional()
  @IsEnum(AlertStatus)
  status?: AlertStatus;

  @ApiPropertyOptional({ enum: Severity })
  @IsOptional()
  @IsEnum(Severity)
  severity?: Severity;

  @ApiPropertyOptional({ description: 'Only incidents of this server' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  serverId?: number;
}