import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateAlertRuleDto } from './create-alert-rule.dto.js';

// A rule cannot move to another server: create a new rule instead.
export class UpdateAlertRuleDto extends PartialType(
  OmitType(CreateAlertRuleDto, ['serverId'] as const),
) {}