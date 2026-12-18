import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppStatus } from '@prisma/client';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateApplicationDto {
  @ApiProperty({ example: 'billing-api' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: '1.4.2' })
  @IsString()
  @IsNotEmpty()
  version: string;

  @ApiPropertyOptional({ enum: AppStatus, default: AppStatus.RUNNING })
  @IsOptional()
  @IsEnum(AppStatus)
  status?: AppStatus;

  @ApiProperty({ example: 1, description: 'Server that runs the application' })
  @IsInt()
  serverId: number;

  @ApiProperty({
    example: 1,
    description: 'Environment (must belong to the same project as the server)',
  })
  @IsInt()
  environmentId: number;
}