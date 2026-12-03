import { PartialType } from '@nestjs/swagger';
import { CreateServerDto } from './create-server.dto.js';

// Every field becomes optional, validators are kept.
export class UpdateServerDto extends PartialType(CreateServerDto) {}