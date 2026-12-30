import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ProjectStatus,
  TaskPriority,
  TaskStatus,
  type DashboardSummary,
  type PaginatedResult,
  type ProjectSummary,
  type TaskItem,
} from '@taskflow/shared';
import {
  patchDashboardSummaryForStatusChange,
  patchProjectCountsForStatusChange,
  patchTaskInListResult,
} from './task-cache';

const baseTask: TaskItem = {
  id: 't-1',
  userId: 'u-1',
  projectId: 'p-1',
  name: 'Ship optimistic updates',
  description: null,
  priority: TaskPriority.HIGH,
  status: TaskStatus.PENDING,
  dueDate: '2026-12-31T00:00:00.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  project: { id: 'p-1', name: 'Core App' },
};

const baseList: PaginatedResult<TaskItem> = {
  items: [baseTask],
  meta: {
    page: 1,
    limit: 10,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
};

describe('task-cache optimistic helpers', () => {
  it('updates task status in place for unfiltered list queries', () => {
    const updated = patchTaskInListResult(
      baseList,
      't-1',
      { status: TaskStatus.COMPLETED },
      ['tasks', { status: '' }],
    );
    assert.equal(updated?.items.length, 1);
    assert.equal(updated?.items[0].status, TaskStatus.COMPLETED);
    assert.equal(updated?.meta.total, 1);
  });

  it('removes task and decrements meta.total when status no longer matches active filter', () => {
    const updated = patchTaskInListResult(
      baseList,
      't-1',
      { status: TaskStatus.COMPLETED },
      ['tasks', { status: TaskStatus.PENDING }],
    );
    assert.equal(updated?.items.length, 0);
    assert.equal(updated?.meta.total, 0);
    assert.equal(updated?.meta.totalPages, 1);
  });

  it('updates priority without removing task from status-filtered list', () => {
    const updated = patchTaskInListResult(
      baseList,
      't-1',
      { priority: TaskPriority.LOW },
      ['tasks', { status: TaskStatus.PENDING }],
    );
    assert.equal(updated?.items.length, 1);
    assert.equal(updated?.items[0].priority, TaskPriority.LOW);
  });

  it('updates dashboard counters across PENDING -> COMPLETED -> IN_PROGRESS', () => {
    const initial: DashboardSummary = {
      totalProjects: 2,
      inProgressProjects: 1,
      totalTasks: 5,
      completedTasks: 1,
      pendingTasks: 2,
      inProgressTasks: 2,
    };

    const afterComplete = patchDashboardSummaryForStatusChange(
      initial,
      TaskStatus.PENDING,
      TaskStatus.COMPLETED,
    );
    assert.equal(afterComplete?.completedTasks, 2);
    assert.equal(afterComplete?.pendingTasks, 1);
    assert.equal(afterComplete?.inProgressTasks, 2);

    const afterReopen = patchDashboardSummaryForStatusChange(
      afterComplete,
      TaskStatus.COMPLETED,
      TaskStatus.IN_PROGRESS,
    );
    assert.equal(afterReopen?.completedTasks, 1);
    assert.equal(afterReopen?.pendingTasks, 1);
    assert.equal(afterReopen?.inProgressTasks, 3);
  });

  it('clamps project completedTaskCount within [0, taskCount]', () => {
    const project: ProjectSummary = {
      id: 'p-1',
      userId: 'u-1',
      name: 'Core App',
      description: null,
      status: ProjectStatus.IN_PROGRESS,
      startDate: null,
      endDate: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      taskCount: 2,
      completedTaskCount: 1,
    };

    const inc = patchProjectCountsForStatusChange(project, TaskStatus.PENDING, TaskStatus.COMPLETED);
    assert.equal(inc?.completedTaskCount, 2);

    const capped = patchProjectCountsForStatusChange(inc, TaskStatus.PENDING, TaskStatus.COMPLETED);
    assert.equal(capped?.completedTaskCount, 2);

    const dec = patchProjectCountsForStatusChange(capped, TaskStatus.COMPLETED, TaskStatus.PENDING);
    assert.equal(dec?.completedTaskCount, 1);
  });
});
