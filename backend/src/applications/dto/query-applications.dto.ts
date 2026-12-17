import { ApiPropertyOptional } from '@nestjs/swagger';
import { AppStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class QueryApplicationsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: AppStatus })
  @IsOptional()
  @IsEnum(AppStatus)
  status?: AppStatus;

  @ApiPropertyOptional({ description: 'Only applications on this server' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  serverId?: number;

  @ApiPropertyOptional({ description: 'Only applications in this environment' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  environmentId?: number;

  @ApiPropertyOptional({ description: 'Only applications of this project' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  projectId?: number;
}