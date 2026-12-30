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
import { PaginatedResult, TaskItem } from '@taskflow/shared';
import { AuthenticatedUser } from '../auth/auth.constants';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiResponse, createApiResponse } from '../common/utils/api-response';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @ApiOperation({ summary: 'List authenticated user tasks with search, filter, sort, and pagination' })
  @SwaggerResponse({ status: 200, description: 'Tasks retrieved' })
  async findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryTasksDto,
  ): Promise<ApiResponse<PaginatedResult<TaskItem>>> {
    const result = await this.tasksService.findAll(user.userId, query);
    return createApiResponse('Tasks retrieved', result);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details of a single owned task' })
  @SwaggerResponse({ status: 200, description: 'Task retrieved' })
  @SwaggerResponse({ status: 404, description: 'Task not found' })
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiResponse<TaskItem>> {
    const task = await this.tasksService.findOne(user.userId, id);
    return createApiResponse('Task retrieved', task);
  }

  @Post()
  @ApiOperation({ summary: 'Create a task inside an owned project' })
  @SwaggerResponse({ status: 201, description: 'Task created' })
  @SwaggerResponse({ status: 404, description: 'Project not found' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTaskDto,
  ): Promise<ApiResponse<TaskItem>> {
    const task = await this.tasksService.create(user.userId, dto);
    return createApiResponse('Task created', task);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an owned task' })
  @SwaggerResponse({ status: 200, description: 'Task updated' })
  @SwaggerResponse({ status: 404, description: 'Task or target project not found' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTaskDto,
  ): Promise<ApiResponse<TaskItem>> {
    const task = await this.tasksService.update(user.userId, id, dto);
    return createApiResponse('Task updated', task);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an owned task' })
  @SwaggerResponse({ status: 200, description: 'Task deleted' })
  @SwaggerResponse({ status: 404, description: 'Task not found' })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiResponse<{ deleted: true; id: string }>> {
    const result = await this.tasksService.remove(user.userId, id);
    return createApiResponse('Task deleted', result);
  }
}
