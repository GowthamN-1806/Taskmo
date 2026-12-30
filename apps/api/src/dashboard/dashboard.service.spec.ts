import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PrismaService } from '../prisma/prisma.service';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  it('returns user-scoped aggregate statistics using grouped queries', async () => {
    const seenUserIds: string[] = [];

    const prismaMock = {
      project: {
        groupBy: async ({ where }: { where: { userId: string } }) => {
          seenUserIds.push(where.userId);
          return [
            { status: 'NOT_STARTED', _count: { _all: 1 } },
            { status: 'IN_PROGRESS', _count: { _all: 2 } },
          ];
        },
      },
      task: {
        groupBy: async ({ where }: { where: { userId: string } }) => {
          seenUserIds.push(where.userId);
          return [
            { status: 'COMPLETED', _count: { _all: 2 } },
            { status: 'PENDING', _count: { _all: 2 } },
            { status: 'IN_PROGRESS', _count: { _all: 2 } },
          ];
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
    assert.equal(seenUserIds.length, 2);
    assert.equal(
      seenUserIds.every((id) => id === 'u-123'),
      true,
    );
  });
});
