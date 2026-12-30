import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  TaskPriority as PrismaTaskPriority,
  TaskStatus as PrismaTaskStatus,
} from '@prisma/client';
import {
  PaginatedResult,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '@taskflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  private parseOptionalDate(value: string | null | undefined): Date | null {
    if (value === undefined || value === null || value === '') {
      return null;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid date value');
    }
    return parsed;
  }

  private toTaskItem(task: {
    id: string;
    userId: string;
    projectId: string;
    name: string;
    description: string | null;
    priority: PrismaTaskPriority;
    status: PrismaTaskStatus;
    dueDate: Date | null;
    createdAt: Date;
    updatedAt: Date;
    project?: { id: string; name: string };
  }): TaskItem {
    return {
      id: task.id,
      userId: task.userId,
      projectId: task.projectId,
      name: task.name,
      description: task.description,
      priority: task.priority as unknown as TaskPriority,
      status: task.status as unknown as TaskStatus,
      dueDate: task.dueDate ? task.dueDate.toISOString() : null,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
      ...(task.project ? { project: task.project } : {}),
    };
  }

  private async assertProjectOwnedByUser(
    userId: string,
    projectId: string,
  ): Promise<void> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, userId },
      select: { id: true },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
  }

  async findAll(
    userId: string,
    query: QueryTasksDto,
  ): Promise<PaginatedResult<TaskItem>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const order = query.order ?? 'desc';

    const dueDateFrom = this.parseOptionalDate(query.dueDateFrom);
    const dueDateTo = this.parseOptionalDate(query.dueDateTo);
    if (dueDateFrom && dueDateTo && dueDateTo.getTime() < dueDateFrom.getTime()) {
      throw new BadRequestException(
        'dueDateTo cannot be earlier than dueDateFrom',
      );
    }

    const where: Prisma.TaskWhereInput = {
      userId,
      ...(query.projectId ? { projectId: query.projectId } : {}),
      ...(query.status
        ? { status: query.status as unknown as PrismaTaskStatus }
        : {}),
      ...(query.priority
        ? { priority: query.priority as unknown as PrismaTaskPriority }
        : {}),
      ...(query.search
        ? { name: { contains: query.search, mode: 'insensitive' } }
        : {}),
      ...(dueDateFrom || dueDateTo
        ? {
            dueDate: {
              ...(dueDateFrom ? { gte: dueDateFrom } : {}),
              ...(dueDateTo ? { lte: dueDateTo } : {}),
            },
          }
        : {}),
    };

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        orderBy: { [sortBy]: order },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          project: {
            select: { id: true, name: true },
          },
        },
      }),
      this.prisma.task.count({ where }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items: tasks.map((task) => this.toTaskItem(task)),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findOne(userId: string, taskId: string): Promise<TaskItem> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, userId },
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return this.toTaskItem(task);
  }

  async create(userId: string, dto: CreateTaskDto): Promise<TaskItem> {
    await this.assertProjectOwnedByUser(userId, dto.projectId);

    const task = await this.prisma.task.create({
      data: {
        userId,
        projectId: dto.projectId,
        name: dto.name.trim(),
        description: dto.description ?? null,
        priority: (dto.priority ?? TaskPriority.MEDIUM) as unknown as PrismaTaskPriority,
        status: (dto.status ?? TaskStatus.PENDING) as unknown as PrismaTaskStatus,
        dueDate: this.parseOptionalDate(dto.dueDate),
      },
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
    });

    return this.toTaskItem(task);
  }

  async update(
    userId: string,
    taskId: string,
    dto: UpdateTaskDto,
  ): Promise<TaskItem> {
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, userId },
      select: { id: true, projectId: true },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    if (dto.projectId && dto.projectId !== existing.projectId) {
      await this.assertProjectOwnedByUser(userId, dto.projectId);
    }

    const updated = await this.prisma.task.update({
      where: { id: existing.id },
      data: {
        ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.priority !== undefined
          ? { priority: dto.priority as unknown as PrismaTaskPriority }
          : {}),
        ...(dto.status !== undefined
          ? { status: dto.status as unknown as PrismaTaskStatus }
          : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: this.parseOptionalDate(dto.dueDate) }
          : {}),
      },
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
    });

    return this.toTaskItem(updated);
  }

  async remove(
    userId: string,
    taskId: string,
  ): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.task.findFirst({
      where: { id: taskId, userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    await this.prisma.task.delete({
      where: { id: existing.id },
    });

    return { deleted: true, id: existing.id };
  }
}
