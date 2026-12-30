import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse as SwaggerResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PaginatedResult, ProjectSummary } from '@taskflow/shared';
import { AuthenticatedUser } from '../auth/auth.constants';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiResponse, createApiResponse } from '../common/utils/api-response';
import { CreateProjectDto } from './dto/create-project.dto';
import { QueryProjectsDto } from './dto/query-projects.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  @ApiOperation({ summary: 'List authenticated user projects with search, filter, sort, and pagination' })
  @SwaggerResponse({ status: 200, description: 'Projects retrieved' })
  async findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryProjectsDto,
  ): Promise<ApiResponse<PaginatedResult<ProjectSummary>>> {
    const result = await this.projectsService.findAll(user.userId, query);
    return createApiResponse('Projects retrieved', result);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details of a single owned project' })
  @SwaggerResponse({ status: 200, description: 'Project retrieved' })
  @SwaggerResponse({ status: 404, description: 'Project not found' })
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiResponse<ProjectSummary>> {
    const project = await this.projectsService.findOne(user.userId, id);
    return createApiResponse('Project retrieved', project);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new project for the authenticated user' })
  @SwaggerResponse({ status: 201, description: 'Project created' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProjectDto,
  ): Promise<ApiResponse<ProjectSummary>> {
    const project = await this.projectsService.create(user.userId, dto);
    return createApiResponse('Project created', project);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an owned project' })
  @SwaggerResponse({ status: 200, description: 'Project updated' })
  @SwaggerResponse({ status: 404, description: 'Project not found' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ): Promise<ApiResponse<ProjectSummary>> {
    const project = await this.projectsService.update(user.userId, id, dto);
    return createApiResponse('Project updated', project);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an owned project and its tasks (cascade)' })
  @SwaggerResponse({ status: 200, description: 'Project deleted' })
  @SwaggerResponse({ status: 404, description: 'Project not found' })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiResponse<{ deleted: true; id: string }>> {
    const result = await this.projectsService.remove(user.userId, id);
    return createApiResponse('Project deleted', result);
  }
}
