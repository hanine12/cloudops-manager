import { PartialType } from '@nestjs/swagger';
import { CreateApplicationDto } from './create-application.dto.js';

// Every field becomes optional, validators are kept.
export class UpdateApplicationDto extends PartialType(CreateApplicationDto) {}