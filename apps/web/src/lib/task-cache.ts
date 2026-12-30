import type { QueryClient, QueryKey } from '@tanstack/react-query';
import {
  TaskStatus,
  type DashboardSummary,
  type PaginatedResult,
  type ProjectSummary,
  type TaskItem,
  type TaskPriority,
} from '@taskflow/shared';
import { queryKeys } from './query-keys';

export interface TaskPatch {
  projectId?: string;
  name?: string;
  description?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
}

export interface TaskUpdateSnapshot {
  taskQueries: Array<[QueryKey, PaginatedResult<TaskItem> | undefined]>;
  dashboard: DashboardSummary | undefined;
  projectListQueries: Array<[QueryKey, PaginatedResult<ProjectSummary> | undefined]>;
  projectDetailQueries: Array<[QueryKey, ProjectSummary | undefined]>;
}

/**
 * Pure helper: updates a task inside a cached PaginatedResult<TaskItem>.
 * If the query key specifies a strict `status` filter and the task's updated
 * status no longer matches it, the task is removed from that list and meta.total
 * is decremented so filtered views remain accurate immediately.
 */
export function patchTaskInListResult(
  result: PaginatedResult<TaskItem> | undefined,
  taskId: string,
  patch: TaskPatch,
  queryKey: QueryKey,
): PaginatedResult<TaskItem> | undefined {
  if (!result || !Array.isArray(result.items)) return result;
  const idx = result.items.findIndex((item) => item.id === taskId);
  if (idx === -1) return result;

  const existing = result.items[idx];
  const nextTask: TaskItem = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  // Detect explicit status filter in query key shape: ['tasks', { status: '...' }]
  const filters =
    queryKey.length >= 2 && typeof queryKey[1] === 'object' && queryKey[1] !== null
      ? (queryKey[1] as { status?: string })
      : null;
  const filterStatus = filters?.status;

  if (filterStatus && patch.status && filterStatus !== patch.status) {
    const nextItems = result.items.filter((item) => item.id !== taskId);
    const nextTotal = Math.max(0, result.meta.total - 1);
    const nextTotalPages = Math.max(1, Math.ceil(nextTotal / Math.max(1, result.meta.limit)));
    return {
      items: nextItems,
      meta: {
        ...result.meta,
        total: nextTotal,
        totalPages: nextTotalPages,
        hasNextPage: result.meta.page < nextTotalPages,
      },
    };
  }

  const nextItems = result.items.slice();
  nextItems[idx] = nextTask;
  return {
    ...result,
    items: nextItems,
  };
}

/**
 * Pure helper: updates DashboardSummary counters when a task transitions status.
 */
export function patchDashboardSummaryForStatusChange(
  summary: DashboardSummary | undefined,
  previousStatus: TaskStatus,
  nextStatus: TaskStatus,
): DashboardSummary | undefined {
  if (!summary || previousStatus === nextStatus) return summary;

  let completedTasks = summary.completedTasks;
  let pendingTasks = summary.pendingTasks;
  let inProgressTasks = summary.inProgressTasks;

  if (previousStatus === TaskStatus.COMPLETED) completedTasks = Math.max(0, completedTasks - 1);
  else if (previousStatus === TaskStatus.PENDING) pendingTasks = Math.max(0, pendingTasks - 1);
  else if (previousStatus === TaskStatus.IN_PROGRESS) inProgressTasks = Math.max(0, inProgressTasks - 1);

  if (nextStatus === TaskStatus.COMPLETED) completedTasks += 1;
  else if (nextStatus === TaskStatus.PENDING) pendingTasks += 1;
  else if (nextStatus === TaskStatus.IN_PROGRESS) inProgressTasks += 1;

  return {
    ...summary,
    completedTasks,
    pendingTasks,
    inProgressTasks,
  };
}

/**
 * Pure helper: updates a project's completedTaskCount when a task transitions to/from COMPLETED.
 */
export function patchProjectCountsForStatusChange(
  project: ProjectSummary | undefined,
  previousStatus: TaskStatus,
  nextStatus: TaskStatus,
): ProjectSummary | undefined {
  if (!project || previousStatus === nextStatus) return project;
  if (typeof project.completedTaskCount !== 'number') return project;

  let delta = 0;
  if (previousStatus !== TaskStatus.COMPLETED && nextStatus === TaskStatus.COMPLETED) delta = 1;
  else if (previousStatus === TaskStatus.COMPLETED && nextStatus !== TaskStatus.COMPLETED) delta = -1;

  if (delta === 0) return project;
  const max = typeof project.taskCount === 'number' ? project.taskCount : Number.MAX_SAFE_INTEGER;
  return {
    ...project,
    completedTaskCount: Math.max(0, Math.min(max, project.completedTaskCount + delta)),
  };
}

/**
 * Cancels ongoing queries, snapshots affected cache entries, and optimistically
 * applies a task update across ALL cached task lists, dashboard counters, and
 * owning project progress counts.
 */
export async function applyOptimisticTaskUpdate(
  queryClient: QueryClient,
  taskId: string,
  previousTask: TaskItem | undefined,
  patch: TaskPatch,
): Promise<TaskUpdateSnapshot> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: queryKeys.tasks.all }),
    queryClient.cancelQueries({ queryKey: queryKeys.dashboard }),
    queryClient.cancelQueries({ queryKey: queryKeys.projects.all }),
  ]);

  const taskQueries = queryClient.getQueriesData<PaginatedResult<TaskItem>>({
    queryKey: queryKeys.tasks.all,
  });
  const dashboard = queryClient.getQueryData<DashboardSummary>(queryKeys.dashboard);
  const projectListQueries = queryClient.getQueriesData<PaginatedResult<ProjectSummary>>({
    queryKey: queryKeys.projects.all,
  });
  const projectDetailQueries = queryClient.getQueriesData<ProjectSummary>({
    queryKey: ['projects'],
  });

  // Patch every task list cache.
  for (const [key, data] of taskQueries) {
    if (!data || !Array.isArray(data.items)) continue;
    const next = patchTaskInListResult(data, taskId, patch, key);
    if (next !== data) {
      queryClient.setQueryData(key, next);
    }
  }

  // If status changed and we know the previous task, update dashboard & project counts immediately.
  if (previousTask && patch.status && patch.status !== previousTask.status) {
    if (dashboard) {
      queryClient.setQueryData(
        queryKeys.dashboard,
        patchDashboardSummaryForStatusChange(dashboard, previousTask.status, patch.status),
      );
    }

    for (const [key, data] of projectListQueries) {
      if (!data || !Array.isArray((data as PaginatedResult<ProjectSummary>).items)) continue;
      const idx = data.items.findIndex((p) => p.id === previousTask.projectId);
      if (idx === -1) continue;
      const updated = patchProjectCountsForStatusChange(
        data.items[idx],
        previousTask.status,
        patch.status,
      );
      if (updated && updated !== data.items[idx]) {
        const nextItems = data.items.slice();
        nextItems[idx] = updated;
        queryClient.setQueryData(key, { ...data, items: nextItems });
      }
    }

    for (const [key, data] of projectDetailQueries) {
      if (!data || Array.isArray((data as unknown as PaginatedResult<ProjectSummary>).items)) continue;
      if ((data as ProjectSummary).id !== previousTask.projectId) continue;
      const updated = patchProjectCountsForStatusChange(
        data as ProjectSummary,
        previousTask.status,
        patch.status,
      );
      if (updated && updated !== data) {
        queryClient.setQueryData(key, updated);
      }
    }
  }

  return {
    taskQueries,
    dashboard,
    projectListQueries,
    projectDetailQueries,
  };
}

/**
 * Restores all cached slices from a snapshot if an optimistic mutation fails.
 */
export function restoreTaskUpdateSnapshot(
  queryClient: QueryClient,
  snapshot: TaskUpdateSnapshot | undefined,
): void {
  if (!snapshot) return;
  for (const [key, data] of snapshot.taskQueries) {
    queryClient.setQueryData(key, data);
  }
  if (snapshot.dashboard !== undefined) {
    queryClient.setQueryData(queryKeys.dashboard, snapshot.dashboard);
  }
  for (const [key, data] of snapshot.projectListQueries) {
    if (data && Array.isArray(data.items)) {
      queryClient.setQueryData(key, data);
    }
  }
  for (const [key, data] of snapshot.projectDetailQueries) {
    if (data && !Array.isArray((data as unknown as PaginatedResult<ProjectSummary>).items)) {
      queryClient.setQueryData(key, data);
    }
  }
}

/**
 * Replaces a task in cached lists with the authoritative server response.
 */
export function replaceTaskInCaches(queryClient: QueryClient, updatedTask: TaskItem): void {
  const taskQueries = queryClient.getQueriesData<PaginatedResult<TaskItem>>({
    queryKey: queryKeys.tasks.all,
  });
  for (const [key, data] of taskQueries) {
    if (!data || !Array.isArray(data.items)) continue;
    const idx = data.items.findIndex((t) => t.id === updatedTask.id);
    if (idx === -1) continue;
    const nextItems = data.items.slice();
    nextItems[idx] = updatedTask;
    queryClient.setQueryData(key, { ...data, items: nextItems });
  }
}

/**
 * Finds the latest cached TaskItem by id across all cached task lists.
 */
export function findTaskInCaches(
  queryClient: QueryClient,
  taskId: string,
): TaskItem | undefined {
  const taskQueries = queryClient.getQueriesData<PaginatedResult<TaskItem>>({
    queryKey: queryKeys.tasks.all,
  });
  for (const [, data] of taskQueries) {
    const found = data?.items?.find((t) => t.id === taskId);
    if (found) return found;
  }
  return undefined;
}
