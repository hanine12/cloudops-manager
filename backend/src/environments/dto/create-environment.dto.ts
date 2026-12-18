import { ApiProperty } from '@nestjs/swagger';
import { EnvName } from '@prisma/client';
import { IsEnum, IsInt } from 'class-validator';

export class CreateEnvironmentDto {
  @ApiProperty({ enum: EnvName, example: EnvName.PROD })
  @IsEnum(EnvName)
  name: EnvName;

  @ApiProperty({ example: 1, description: 'Id of the project it belongs to' })
  @IsInt()
  projectId: number;
}