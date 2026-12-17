import { ApiProperty } from '@nestjs/swagger';
import { IsInt } from 'class-validator';

export class AssignProjectDto {
  @ApiProperty({ example: 1, description: 'Id of the project to assign' })
  @IsInt()
  projectId: number;
}