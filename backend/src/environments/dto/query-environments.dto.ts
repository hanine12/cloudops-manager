import { ApiPropertyOptional } from '@nestjs/swagger';
import { EnvName } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional } from 'class-validator';

// No pagination: a project has at most 3 environments (DEV, STAGING, PROD).
export class QueryEnvironmentsDto {
  @ApiPropertyOptional({ description: 'Only environments of this project' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  projectId?: number;

  @ApiPropertyOptional({ enum: EnvName })
  @IsOptional()
  @IsEnum(EnvName)
  name?: EnvName;
}