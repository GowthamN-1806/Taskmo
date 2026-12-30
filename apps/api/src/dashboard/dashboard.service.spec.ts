import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PrismaService } from '../prisma/prisma.service';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  it('returns user-scoped aggregate statistics', async () => {
    const projectCounts = [3, 2]; // totalProjects, inProgressProjects
    const taskCounts = [6, 2, 2, 2]; // totalTasks, completedTasks, pendingTasks, inProgressTasks

    let pIdx = 0;
    let tIdx = 0;
    const seenUserIds: string[] = [];

    const prismaMock = {
      project: {
        count: async ({ where }: { where: { userId: string } }) => {
          seenUserIds.push(where.userId);
          return projectCounts[pIdx++];
        },
      },
      task: {
        count: async ({ where }: { where: { userId: string } }) => {
          seenUserIds.push(where.userId);
          return taskCounts[tIdx++];
        },
      },
    } as unknown as PrismaService;

    const service = new DashboardService(prismaMock);
    const summary = await service.getSummary('u-123');

    assert.deepEqual(summary, {
      totalProjects: 3,
      inProgressProjects: 2,
      totalTasks: 6,
      completedTasks: 2,
      pendingTasks: 2,
      inProgressTasks: 2,
    });
    assert.equal(
      seenUserIds.every((id) => id === 'u-123'),
      true,
    );
  });
});
