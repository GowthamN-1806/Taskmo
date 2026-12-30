import { Injectable } from '@nestjs/common';
import {
  ProjectStatus as PrismaProjectStatus,
  TaskStatus as PrismaTaskStatus,
} from '@prisma/client';
import { DashboardSummary } from '@taskflow/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(userId: string): Promise<DashboardSummary> {
    const [
      totalProjects,
      inProgressProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
    ] = await Promise.all([
      this.prisma.project.count({ where: { userId } }),
      this.prisma.project.count({
        where: { userId, status: PrismaProjectStatus.IN_PROGRESS },
      }),
      this.prisma.task.count({ where: { userId } }),
      this.prisma.task.count({
        where: { userId, status: PrismaTaskStatus.COMPLETED },
      }),
      this.prisma.task.count({
        where: { userId, status: PrismaTaskStatus.PENDING },
      }),
      this.prisma.task.count({
        where: { userId, status: PrismaTaskStatus.IN_PROGRESS },
      }),
    ]);

    return {
      totalProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressProjects,
      inProgressTasks,
    };
  }
}
