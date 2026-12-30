import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  it('blocks task creation under a project not owned by the authenticated user', async () => {
    const prismaMock = {
      project: {
        findFirst: async () => null,
      },
    } as unknown as PrismaService;

    const service = new TasksService(prismaMock);
    await assert.rejects(
      async () =>
        service.create('u-1', {
          projectId: 'p-other-user',
          name: 'Unauthorized task',
        }),
      NotFoundException,
    );
  });

  it('rejects invalid dueDateFrom/dueDateTo filter range', async () => {
    const service = new TasksService({} as PrismaService);
    await assert.rejects(
      async () =>
        service.findAll('u-1', {
          dueDateFrom: '2027-02-01',
          dueDateTo: '2027-01-01',
        }),
      BadRequestException,
    );
  });

  it('throws NotFoundException when deleting another user task', async () => {
    const prismaMock = {
      task: {
        findFirst: async () => null,
      },
    } as unknown as PrismaService;

    const service = new TasksService(prismaMock);
    await assert.rejects(
      async () => service.remove('u-1', 't-other-user'),
      NotFoundException,
    );
  });
});
