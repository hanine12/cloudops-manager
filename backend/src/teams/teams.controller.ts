import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator.js';
import { AddMemberDto } from './dto/add-member.dto.js';
import { AssignProjectDto } from './dto/assign-project.dto.js';
import { CreateTeamDto } from './dto/create-team.dto.js';
import { QueryTeamsDto } from './dto/query-teams.dto.js';
import { UpdateTeamDto } from './dto/update-team.dto.js';
import { TeamsService } from './teams.service.js';

@ApiTags('teams')
@ApiBearerAuth()
@Controller('teams')
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  // No @Roles on reads: any logged-in user (Viewer included) can read.
  @ApiOperation({ summary: 'List teams' })
  @Get()
  findAll(@Query() query: QueryTeamsDto) {
    return this.teamsService.findAll(query);
  }

  @ApiOperation({ summary: 'Get one team' })
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.teamsService.findOne(id);
  }

  @ApiOperation({ summary: 'Create a team' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Post()
  create(@Body() dto: CreateTeamDto) {
    return this.teamsService.create(dto);
  }

  @ApiOperation({ summary: 'Update a team' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTeamDto) {
    return this.teamsService.update(id, dto);
  }

  @ApiOperation({ summary: 'Delete a team' })
  @Roles(Role.ADMIN)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.teamsService.remove(id);
  }

  // ---------- members ----------

  @ApiOperation({ summary: 'Add a member to a team' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Post(':id/members')
  addMember(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddMemberDto,
  ) {
    return this.teamsService.addMember(id, dto);
  }

  @ApiOperation({ summary: 'Remove a member from a team' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Delete(':id/members/:userId')
  removeMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.teamsService.removeMember(id, userId);
  }

  // ---------- project assignments ----------

  @ApiOperation({ summary: 'Assign a project to a team' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Post(':id/projects')
  assignProject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignProjectDto,
  ) {
    return this.teamsService.assignProject(id, dto);
  }

  @ApiOperation({ summary: 'Unassign a project from a team' })
  @Roles(Role.ADMIN, Role.DEVOPS)
  @Delete(':id/projects/:projectId')
  unassignProject(
    @Param('id', ParseIntPipe) id: number,
    @Param('projectId', ParseIntPipe) projectId: number,
  ) {
    return this.teamsService.unassignProject(id, projectId);
  }
}