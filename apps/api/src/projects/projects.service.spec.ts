import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from './projects.service';

describe('ProjectsService', () => {
  it('rejects project creation when endDate is earlier than startDate', async () => {
    const service = new ProjectsService({} as PrismaService);
    await assert.rejects(
      async () =>
        service.create('u-1', {
          name: 'Invalid Range',
          startDate: '2027-02-01',
          endDate: '2027-01-01',
        }),
      BadRequestException,
    );
  });

  it('throws NotFoundException when accessing another user project', async () => {
    const prismaMock = {
      project: {
        findFirst: async () => null,
      },
      task: {
        count: async () => 0,
      },
    } as unknown as PrismaService;

    const service = new ProjectsService(prismaMock);
    await assert.rejects(
      async () => service.findOne('u-1', 'other-user-project-id'),
      NotFoundException,
    );
  });

  it('returns paginated projects with grouped completedTaskCount', async () => {
    const now = new Date('2026-12-30T00:00:00.000Z');
    const prismaMock = {
      project: {
        findMany: async () => [
          {
            id: 'p-1',
            userId: 'u-1',
            name: 'Website',
            description: null,
            status: 'IN_PROGRESS',
            startDate: null,
            endDate: null,
            createdAt: now,
            updatedAt: now,
            _count: { tasks: 3 },
          },
        ],
        count: async () => 1,
      },
      task: {
        groupBy: async () => [
          { projectId: 'p-1', _count: { _all: 2 } },
        ],
      },
    } as unknown as PrismaService;

    const service = new ProjectsService(prismaMock);
    const result = await service.findAll('u-1', { page: 1, limit: 10 });

    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].taskCount, 3);
    assert.equal(result.items[0].completedTaskCount, 2);
    assert.equal(result.meta.total, 1);
    assert.equal(result.meta.totalPages, 1);
  });
});
