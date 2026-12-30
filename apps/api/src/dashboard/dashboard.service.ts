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
    // 2 grouped queries instead of 6 separate COUNT(*) queries (3x fewer DB round-trips).
    const [projectGroups, taskGroups] = await Promise.all([
      this.prisma.project.groupBy({
        by: ['status'],
        where: { userId },
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['status'],
        where: { userId },
        _count: { _all: true },
      }),
    ]);

    let totalProjects = 0;
    let inProgressProjects = 0;
    for (const row of projectGroups) {
      totalProjects += row._count._all;
      if (row.status === PrismaProjectStatus.IN_PROGRESS) {
        inProgressProjects = row._count._all;
      }
    }

    let totalTasks = 0;
    let completedTasks = 0;
    let pendingTasks = 0;
    let inProgressTasks = 0;
    for (const row of taskGroups) {
      totalTasks += row._count._all;
      if (row.status === PrismaTaskStatus.COMPLETED) {
        completedTasks = row._count._all;
      } else if (row.status === PrismaTaskStatus.PENDING) {
        pendingTasks = row._count._all;
      } else if (row.status === PrismaTaskStatus.IN_PROGRESS) {
        inProgressTasks = row._count._all;
      }
    }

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
