import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Max, Min } from 'class-validator';

export class CreateMetricDto {
  @ApiProperty({ example: 42.5, minimum: 0, maximum: 100, description: 'CPU usage in %' })
  @IsNumber()
  @Min(0)
  @Max(100)
  cpuUsage: number;

  @ApiProperty({ example: 61, minimum: 0, maximum: 100, description: 'RAM usage in %' })
  @IsNumber()
  @Min(0)
  @Max(100)
  ramUsage: number;
}