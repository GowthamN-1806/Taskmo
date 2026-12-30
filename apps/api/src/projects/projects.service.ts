import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ProjectStatus as PrismaProjectStatus,
  TaskStatus as PrismaTaskStatus,
} from '@prisma/client';
import {
  PaginatedResult,
  ProjectStatus,
  ProjectSummary,
} from '@taskflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { QueryProjectsDto } from './dto/query-projects.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private assertValidDateRange(
    startDate: Date | null,
    endDate: Date | null,
  ): void {
    if (startDate && endDate && endDate.getTime() < startDate.getTime()) {
      throw new BadRequestException(
        'End date cannot be earlier than start date',
      );
    }
  }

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

  private toProjectSummary(
    project: {
      id: string;
      userId: string;
      name: string;
      description: string | null;
      status: PrismaProjectStatus;
      startDate: Date | null;
      endDate: Date | null;
      createdAt: Date;
      updatedAt: Date;
    },
    counts?: { taskCount: number; completedTaskCount: number },
  ): ProjectSummary {
    return {
      id: project.id,
      userId: project.userId,
      name: project.name,
      description: project.description,
      status: project.status as unknown as ProjectStatus,
      startDate: project.startDate ? project.startDate.toISOString() : null,
      endDate: project.endDate ? project.endDate.toISOString() : null,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
      ...(counts
        ? {
            taskCount: counts.taskCount,
            completedTaskCount: counts.completedTaskCount,
          }
        : {}),
    };
  }

  async findAll(
    userId: string,
    query: QueryProjectsDto,
  ): Promise<PaginatedResult<ProjectSummary>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const order = query.order ?? 'desc';

    const where: Prisma.ProjectWhereInput = {
      userId,
      ...(query.status
        ? { status: query.status as unknown as PrismaProjectStatus }
        : {}),
      ...(query.search
        ? { name: { contains: query.search, mode: 'insensitive' } }
        : {}),
    };

    const [projects, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        orderBy: { [sortBy]: order },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: {
            select: { tasks: true },
          },
        },
      }),
      this.prisma.project.count({ where }),
    ]);

    // Single grouped query for completed task counts (avoids N+1 queries).
    const projectIds = projects.map((p) => p.id);
    const completedMap = new Map<string, number>();
    if (projectIds.length > 0) {
      const completedCounts = await this.prisma.task.groupBy({
        by: ['projectId'],
        where: {
          userId,
          projectId: { in: projectIds },
          status: PrismaTaskStatus.COMPLETED,
        },
        _count: { _all: true },
      });
      for (const row of completedCounts) {
        completedMap.set(row.projectId, row._count._all);
      }
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items: projects.map((p) =>
        this.toProjectSummary(p, {
          taskCount: p._count.tasks,
          completedTaskCount: completedMap.get(p.id) ?? 0,
        }),
      ),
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

  async findOne(userId: string, projectId: string): Promise<ProjectSummary> {
    const [project, completedTaskCount] = await Promise.all([
      this.prisma.project.findFirst({
        where: { id: projectId, userId },
        include: {
          _count: {
            select: { tasks: true },
          },
        },
      }),
      this.prisma.task.count({
        where: {
          userId,
          projectId,
          status: PrismaTaskStatus.COMPLETED,
        },
      }),
    ]);

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return this.toProjectSummary(project, {
      taskCount: project._count.tasks,
      completedTaskCount,
    });
  }

  async create(userId: string, dto: CreateProjectDto): Promise<ProjectSummary> {
    const startDate = this.parseOptionalDate(dto.startDate);
    const endDate = this.parseOptionalDate(dto.endDate);
    this.assertValidDateRange(startDate, endDate);

    const project = await this.prisma.project.create({
      data: {
        userId,
        name: dto.name.trim(),
        description: dto.description ?? null,
        status: (dto.status ?? ProjectStatus.NOT_STARTED) as unknown as PrismaProjectStatus,
        startDate,
        endDate,
      },
    });

    return this.toProjectSummary(project, {
      taskCount: 0,
      completedTaskCount: 0,
    });
  }

  async update(
    userId: string,
    projectId: string,
    dto: UpdateProjectDto,
  ): Promise<ProjectSummary> {
    const existing = await this.prisma.project.findFirst({
      where: { id: projectId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Project not found');
    }

    const nextStartDate =
      dto.startDate !== undefined
        ? this.parseOptionalDate(dto.startDate)
        : existing.startDate;
    const nextEndDate =
      dto.endDate !== undefined
        ? this.parseOptionalDate(dto.endDate)
        : existing.endDate;

    this.assertValidDateRange(nextStartDate, nextEndDate);

    const updated = await this.prisma.project.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.status !== undefined
          ? { status: dto.status as unknown as PrismaProjectStatus }
          : {}),
        ...(dto.startDate !== undefined ? { startDate: nextStartDate } : {}),
        ...(dto.endDate !== undefined ? { endDate: nextEndDate } : {}),
      },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
    });

    const completedTaskCount = await this.prisma.task.count({
      where: {
        userId,
        projectId: updated.id,
        status: PrismaTaskStatus.COMPLETED,
      },
    });

    return this.toProjectSummary(updated, {
      taskCount: updated._count.tasks,
      completedTaskCount,
    });
  }

  async remove(userId: string, projectId: string): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.project.findFirst({
      where: { id: projectId, userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Project not found');
    }

    await this.prisma.project.delete({
      where: { id: existing.id },
    });

    return { deleted: true, id: existing.id };
  }
}
