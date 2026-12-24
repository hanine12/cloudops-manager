import { ApiProperty } from '@nestjs/swagger';
import { MetricType, Severity } from '@prisma/client';
import { IsEnum, IsInt, IsNumber, Max, Min } from 'class-validator';

export class CreateAlertRuleDto {
  @ApiProperty({ example: 1, description: 'Server the rule watches' })
  @IsInt()
  serverId: number;

  @ApiProperty({ enum: MetricType, example: MetricType.CPU })
  @IsEnum(MetricType)
  metric: MetricType;

  @ApiProperty({
    example: 90,
    minimum: 0,
    maximum: 100,
    description: 'An incident opens when the usage goes above this percentage',
  })
  @IsNumber()
  @Min(0)
  @Max(100)
  threshold: number;

  @ApiProperty({ enum: Severity, example: Severity.CRITICAL })
  @IsEnum(Severity)
  severity: Severity;
}