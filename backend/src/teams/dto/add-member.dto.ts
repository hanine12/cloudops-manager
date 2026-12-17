import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

export class AddMemberDto {
  @ApiProperty({ example: 2, description: 'Id of the user to add' })
  @IsInt()
  userId: number;

  @ApiPropertyOptional({ example: 'lead', default: 'member' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  roleInTeam?: string;
}