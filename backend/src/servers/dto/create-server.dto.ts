import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ServerStatus } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsIP,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateServerDto {
  @ApiProperty({ example: 'web-01' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Hetzner' })
  @IsString()
  @IsNotEmpty()
  provider: string;

  @ApiProperty({ example: 'eu-central' })
  @IsString()
  @IsNotEmpty()
  region: string;

  @ApiProperty({ example: 4, description: 'Number of vCPUs' })
  @IsInt()
  @Min(1)
  cpu: number;

  @ApiProperty({ example: 8, description: 'RAM in GB' })
  @IsInt()
  @Min(1)
  ram: number;

  @ApiProperty({ example: 160, description: 'Storage in GB' })
  @IsInt()
  @Min(1)
  storage: number;

  @ApiProperty({ example: '203.0.113.10' })
  @IsIP()
  ip: string;

  @ApiPropertyOptional({ enum: ServerStatus, default: ServerStatus.ONLINE })
  @IsOptional()
  @IsEnum(ServerStatus)
  status?: ServerStatus;

  @ApiProperty({ example: 1, description: 'Id of the project it belongs to' })
  @IsInt()
  projectId: number;
}