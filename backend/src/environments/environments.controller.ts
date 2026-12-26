import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator.js';
import { CreateEnvironmentDto } from './dto/create-environment.dto.js';
import { QueryEnvironmentsDto } from './dto/query-environments.dto.js';
import { EnvironmentsService } from './environments.service.js';

@ApiTags('environments')
@ApiBearerAuth()
@Controller('environments')
export class EnvironmentsController {
  constructor(private readonly environmentsService: EnvironmentsService) {}

  // No @Roles on reads: any logged-in user (Viewer included) can read.
  @ApiOperation({ summary: 'List environments' })
  @Get()
  findAll(@Query() query: QueryEnvironmentsDto) {
    return this.environmentsService.findAll(query);
  }

  @ApiOperation({ summary: 'Get one environment' })
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.environmentsService.findOne(id);
  }

  @ApiOperation({ summary: 'Add an environment to a project' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Post()
  create(@Body() dto: CreateEnvironmentDto) {
    return this.environmentsService.create(dto);
  }

  @ApiOperation({ summary: 'Delete an environment' })
  @Roles(Role.ADMIN)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.environmentsService.remove(id);
  }
}