'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { TaskStatus, type TaskItem } from '@taskflow/shared';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  FolderKanban,
  ListTodo,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { FocusTimer } from '@/components/dashboard/focus-timer';
import { MiniCalendar } from '@/components/dashboard/mini-calendar';
import { ProjectFormModal } from '@/components/projects/project-form-modal';
import { TaskDetailPanel } from '@/components/tasks/task-detail-panel';
import { TaskFormModal } from '@/components/tasks/task-form-modal';
import {
  ProjectStatusBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, Skeleton } from '@/components/ui/feedback';
import { ApiClientError } from '@/lib/api/client';
import { dashboardApi } from '@/lib/api/dashboard.api';
import { projectsApi } from '@/lib/api/projects.api';
import { tasksApi } from '@/lib/api/tasks.api';
import { queryKeys } from '@/lib/query-keys';
import {
  applyOptimisticTaskUpdate,
  findTaskInCaches,
  replaceTaskInCaches,
  restoreTaskUpdateSnapshot,
  type TaskUpdateSnapshot,
} from '@/lib/task-cache';
import { cn, formatDate, isOverdue, toDateInputValue } from '@/lib/utils/cn';
import type { ProjectFormValues, TaskFormValues } from '@/lib/validation/schemas';
import { useAuth } from '@/providers/auth-provider';

export default function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [detailTask, setDetailTask] = useState<TaskItem | null>(null);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskItem | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const summaryQuery = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => dashboardApi.getSummary(),
  });

  const recentProjectsQuery = useQuery({
    queryKey: queryKeys.projects.recent,
    queryFn: () =>
      projectsApi.list({ page: 1, limit: 4, sortBy: 'updatedAt', order: 'desc' }),
  });

  const allProjectsForSelect = useQuery({
    queryKey: queryKeys.projects.options,
    queryFn: () =>
      projectsApi.list({ page: 1, limit: 100, sortBy: 'name', order: 'asc' }),
  });

  const allOpenTasksQuery = useQuery({
    queryKey: queryKeys.tasks.dashboardWork,
    queryFn: () =>
      tasksApi.list({ page: 1, limit: 50, sortBy: 'dueDate', order: 'asc' }),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
  };

  const createProjectMutation = useMutation({
    mutationFn: (values: ProjectFormValues) =>
      projectsApi.create({
        name: values.name,
        description: values.description || null,
        status: values.status,
        startDate: values.startDate || null,
        endDate: values.endDate || null,
      }),
    onSuccess: () => {
      toast.success('Project created');
      setProjectModalOpen(false);
      invalidateAll();
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiClientError ? err.message : 'Failed to create project',
      );
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: (values: TaskFormValues) =>
      tasksApi.create({
        projectId: values.projectId,
        name: values.name,
        description: values.description || null,
        priority: values.priority,
        status: values.status,
        dueDate: values.dueDate || null,
      }),
    onSuccess: () => {
      toast.success('Task created');
      setTaskModalOpen(false);
      invalidateAll();
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiClientError ? err.message : 'Failed to create task',
      );
    },
  });

  const updateTaskMutation = useMutation<
    { res: TaskItem; silent: boolean },
    unknown,
    {
      id: string;
      payload: Parameters<typeof tasksApi.update>[1];
      silent?: boolean;
    },
    { snapshot: TaskUpdateSnapshot; previousDetail: TaskItem | null }
  >({
    mutationFn: ({ id, payload, silent = false }) =>
      tasksApi.update(id, payload).then((res) => ({ res, silent })),
    onMutate: async ({ id, payload }) => {
      pendingRef.current.add(id);
      setPendingTaskIds(new Set(pendingRef.current));
      const previousTask =
        detailTask?.id === id ? detailTask : findTaskInCaches(queryClient, id);
      const previousDetail = detailTask;
      if (detailTask?.id === id) {
        setDetailTask({ ...detailTask, ...payload, updatedAt: new Date().toISOString() });
      }
      const snapshot = await applyOptimisticTaskUpdate(queryClient, id, previousTask, payload);
      return { snapshot, previousDetail };
    },
    onSuccess: ({ res, silent }) => {
      replaceTaskInCaches(queryClient, res);
      if (detailTask?.id === res.id) setDetailTask(res);
      if (!silent) toast.success('Task updated');
      setEditingTask(null);
      setTaskModalOpen(false);
    },
    onError: (err, _vars, ctx) => {
      restoreTaskUpdateSnapshot(queryClient, ctx?.snapshot);
      if (ctx?.previousDetail !== undefined) setDetailTask(ctx.previousDetail);
      toast.error(
        err instanceof ApiClientError ? err.message : 'Failed to update task',
      );
    },
    onSettled: (_data, _err, vars) => {
      pendingRef.current.delete(vars.id);
      setPendingTaskIds(new Set(pendingRef.current));
      if (pendingRef.current.size === 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
        void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all });
      }
    },
  });

  const safeUpdateTask = (
    id: string,
    payload: Parameters<typeof tasksApi.update>[1],
    silent = true,
  ) => {
    if (pendingRef.current.has(id)) return;
    updateTaskMutation.mutate({ id, payload, silent });
  };

  const deleteTaskMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: (_res, id) => {
      toast.success('Task deleted');
      setDeletingTask(null);
      if (detailTask?.id === id) setDetailTask(null);
      invalidateAll();
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiClientError ? err.message : 'Failed to delete task',
      );
    },
  });

  const summary = summaryQuery.data;
  const totalTasks = summary?.totalTasks ?? 0;
  const completedTasks = summary?.completedTasks ?? 0;
  const inProgressTasks = summary?.inProgressTasks ?? 0;
  const pendingTasks = summary?.pendingTasks ?? 0;
  const completionPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const inProgressPct =
    totalTasks > 0 ? Math.round((inProgressTasks / totalTasks) * 100) : 0;
  const pendingPct =
    totalTasks > 0 ? Math.max(0, 100 - completionPct - inProgressPct) : 0;

  // Group real tasks into Overdue / Due Today / Due Soon (next 14 days)
  const allTasks = allOpenTasksQuery.data?.items ?? [];
  const deadlines = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const soonDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const open = allTasks.filter((t) => t.status !== TaskStatus.COMPLETED && t.dueDate);
    return {
      overdue: open.filter((t) => toDateInputValue(t.dueDate) < todayStr).slice(0, 4),
      today: open.filter((t) => toDateInputValue(t.dueDate) === todayStr).slice(0, 4),
      soon: open
        .filter((t) => {
          const d = toDateInputValue(t.dueDate);
          return d > todayStr && d <= soonDate;
        })
        .slice(0, 4),
    };
  }, [allTasks]);

  const hasDeadlines =
    deadlines.overdue.length > 0 ||
    deadlines.today.length > 0 ||
    deadlines.soon.length > 0;

  const firstName = user?.fullName.trim().split(' ')[0] ?? 'there';
  const todayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  const isRefreshing =
    summaryQuery.isFetching ||
    recentProjectsQuery.isFetching ||
    allOpenTasksQuery.isFetching;

  return (
    <div className="space-y-7">
      {/* Editorial Welcome Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-[15px] font-medium text-[var(--text-muted)]">
            {todayLabel}
          </p>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[var(--text)] sm:text-[32px]">
            Good day, {firstName}
          </h1>
          <p className="text-[14px] text-[var(--text-muted)]">
            Your FlowSpace command centre — live across Web and Android.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={invalidateAll} disabled={isRefreshing}>
            <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
            Refresh
          </Button>
          <Button variant="secondary" onClick={() => setProjectModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Create project
          </Button>
          <Button
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
            disabled={(allProjectsForSelect.data?.items.length ?? 0) === 0}
          >
            <Plus className="h-4 w-4" />
            Create task
          </Button>
        </div>
      </div>

      {/* Error State */}
      {summaryQuery.isError && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-[14px] text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          <span>
            {summaryQuery.error instanceof ApiClientError
              ? summaryQuery.error.message
              : 'Failed to load dashboard statistics.'}
          </span>
          <Button variant="secondary" size="sm" onClick={() => void summaryQuery.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {/* Asymmetric Command Centre Hero: Featured Progress Card + 4 Supporting Metrics */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Featured Completion Anchor */}
        <section className="card-surface flex flex-col justify-between border-[var(--brand-border)] bg-[var(--brand-soft)]/50 p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[14px] font-semibold uppercase tracking-wider text-[var(--brand)]">
                Productivity Overview
              </p>
              <p className="tabular-nums mt-2 text-[40px] font-semibold leading-none tracking-tight text-[var(--text)]">
                {completionPct}%
              </p>
              <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
                {totalTasks > 0
                  ? `${completedTasks} of ${totalTasks} tasks completed`
                  : 'Create tasks to measure completion.'}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand)] text-white shadow-[var(--shadow-xs)]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface)] ring-1 ring-[var(--border)]">
              {completionPct > 0 && (
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              )}
              {inProgressPct > 0 && (
                <div
                  className="h-full bg-[var(--brand)] transition-all duration-300"
                  style={{ width: `${inProgressPct}%` }}
                />
              )}
              {pendingPct > 0 && totalTasks > 0 && (
                <div
                  className="h-full bg-slate-300 dark:bg-slate-600 transition-all duration-300"
                  style={{ width: `${pendingPct}%` }}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Done <strong className="tabular-nums">{completedTasks}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--brand)]" />
                Active <strong className="tabular-nums">{inProgressTasks}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                Pending <strong className="tabular-nums">{pendingTasks}</strong>
              </span>
            </div>
          </div>
        </section>

        {/* 2x2 Supporting Metric Grid */}
        <div className="grid grid-cols-2 gap-4 lg:col-span-7">
          {summaryQuery.isLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="card-surface p-5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-4 h-8 w-14" />
                </div>
              ))
            : [
                {
                  label: 'Total Projects',
                  value: summary?.totalProjects ?? 0,
                  sub: 'In your workspace',
                  icon: FolderKanban,
                  cls: 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]',
                },
                {
                  label: 'Active Projects',
                  value: summary?.inProgressProjects ?? 0,
                  sub: 'Currently in progress',
                  icon: Clock,
                  cls: 'bg-[var(--brand-soft)] text-[var(--brand)]',
                },
                {
                  label: 'Completed Tasks',
                  value: completedTasks,
                  sub: 'Finished items',
                  icon: CheckCircle2,
                  cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300',
                },
                {
                  label: 'Pending Tasks',
                  value: pendingTasks,
                  sub: 'Waiting to start',
                  icon: ListTodo,
                  cls: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300',
                },
              ].map(({ label, value, sub, icon: Icon, cls }) => (
                <div key={label} className="card-surface flex flex-col justify-between p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[15px] font-medium text-[var(--text-muted)]">
                      {label}
                    </p>
                    <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', cls)}>
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="tabular-nums text-[30px] font-semibold leading-none tracking-tight text-[var(--text)]">
                      {value}
                    </p>
                    <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">{sub}</p>
                  </div>
                </div>
              ))}
        </div>
      </div>

      {/* Main Split: My Work + Upcoming Deadlines */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* My Work */}
        <section className="card-surface overflow-hidden xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
            <h2 className="text-[17px] font-semibold tracking-tight text-[var(--text)]">
              My Work
            </h2>
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1 text-[15px] font-medium text-[var(--brand)] hover:opacity-80"
            >
              View all tasks
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {allOpenTasksQuery.isLoading ? (
              <div className="space-y-3 p-6">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : allTasks.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<ListTodo className="h-5 w-5" />}
                  title="Your queue is clear"
                  description="Create your first project and add tasks to see your workload here."
                  action={
                    <Button onClick={() => setProjectModalOpen(true)}>
                      <Plus className="h-4 w-4" />
                      Create project
                    </Button>
                  }
                />
              </div>
            ) : (
              allTasks.slice(0, 6).map((task) => {
                const completed = task.status === TaskStatus.COMPLETED;
                const overdue = isOverdue(task.dueDate, task.status);
                return (
                  <div
                    key={task.id}
                    className="flex min-h-[60px] items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <button
                        type="button"
                        disabled={pendingTaskIds.has(task.id)}
                        aria-busy={pendingTaskIds.has(task.id)}
                        aria-pressed={completed}
                        aria-label={completed ? 'Mark as pending' : 'Mark as completed'}
                        onClick={() =>
                          safeUpdateTask(task.id, {
                            status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
                          })
                        }
                        className="shrink-0 text-[var(--text-subtle)] hover:text-[var(--brand)] disabled:opacity-60 cursor-pointer disabled:cursor-wait"
                      >
                        {completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailTask(task)}
                        className="min-w-0 text-left cursor-pointer"
                      >
                        <p
                          className={cn(
                            'truncate text-[14.5px] font-medium text-[var(--text)] hover:text-[var(--brand)]',
                            completed && 'line-through text-[var(--text-muted)]',
                          )}
                        >
                          {task.name}
                        </p>
                        <p className="mt-0.5 text-[15px] text-[var(--text-muted)]">
                          {task.project?.name ?? 'Project'} ·{' '}
                          <span className={cn(overdue && 'font-medium text-red-600 dark:text-red-400')}>
                            Due {formatDate(task.dueDate)}
                          </span>
                        </p>
                      </button>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden sm:inline-flex">
                        <TaskPriorityBadge priority={task.priority} />
                      </span>
                      <TaskStatusBadge status={task.status} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Upcoming Deadlines + Quick Actions */}
        <div className="space-y-6 xl:col-span-5">
          <section className="card-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
              <h2 className="text-[17px] font-semibold tracking-tight text-[var(--text)]">
                Upcoming deadlines
              </h2>
              <CalendarClock className="h-4 w-4 text-[var(--text-muted)]" />
            </div>
            <div className="space-y-4 p-5">
              {!hasDeadlines ? (
                <p className="py-4 text-center text-[15px] text-[var(--text-muted)]">
                  No overdue or upcoming deadlines in the next 14 days.
                </p>
              ) : (
                <>
                  {deadlines.overdue.length > 0 && (
                    <div className="space-y-2">
                      <p className="flex items-center gap-1.5 text-[14px] font-semibold uppercase tracking-wide text-red-600 dark:text-red-400">
                        <AlertCircle className="h-3.5 w-3.5" />
                        Overdue ({deadlines.overdue.length})
                      </p>
                      {deadlines.overdue.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDetailTask(t)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-red-200/70 bg-red-50/60 px-3 py-2 text-left text-[15px] transition-colors hover:bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 cursor-pointer"
                        >
                          <span className="truncate font-medium text-[var(--text)]">{t.name}</span>
                          <span className="tabular-nums shrink-0 text-[14px] font-medium text-red-600 dark:text-red-400">
                            {formatDate(t.dueDate)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {deadlines.today.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[14px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                        Due today ({deadlines.today.length})
                      </p>
                      {deadlines.today.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDetailTask(t)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-hover)] px-3 py-2 text-left text-[15px] hover:border-[var(--border-strong)] cursor-pointer"
                        >
                          <span className="truncate font-medium text-[var(--text)]">{t.name}</span>
                          <TaskPriorityBadge priority={t.priority} />
                        </button>
                      ))}
                    </div>
                  )}

                  {deadlines.soon.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[14px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        Due soon ({deadlines.soon.length})
                      </p>
                      {deadlines.soon.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDetailTask(t)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-hover)] px-3 py-2 text-left text-[15px] hover:border-[var(--border-strong)] cursor-pointer"
                        >
                          <span className="truncate font-medium text-[var(--text)]">{t.name}</span>
                          <span className="tabular-nums shrink-0 text-[14px] text-[var(--text-muted)]">
                            {formatDate(t.dueDate)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          {/* Quick Actions */}
          <section className="card-surface p-5">
            <h2 className="mb-3 text-[15px] font-semibold text-[var(--text)]">
              Quick actions
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" size="sm" onClick={() => setProjectModalOpen(true)}>
                <Plus className="h-4 w-4" />
                New project
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={(allProjectsForSelect.data?.items.length ?? 0) === 0}
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                New task
              </Button>
              <Link href="/projects" className="w-full">
                <Button variant="ghost" size="sm" className="w-full border border-[var(--border-subtle)]">
                  View projects
                </Button>
              </Link>
              <Link href="/tasks" className="w-full">
                <Button variant="ghost" size="sm" className="w-full border border-[var(--border-subtle)]">
                  View tasks
                </Button>
              </Link>
            </div>
          </section>
        </div>
      </div>

      {/* Focus Mode + Mini Calendar Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FocusTimer />
        </div>
        <div className="lg:col-span-7">
          <MiniCalendar tasks={allTasks} />
        </div>
      </div>

      {/* Project Overview Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[19px] font-semibold tracking-tight text-[var(--text)]">
            Project overview
          </h2>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-[15px] font-medium text-[var(--brand)] hover:opacity-80"
          >
            View all
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        {(recentProjectsQuery.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title="No projects yet"
            description="Create a project to organize your upcoming work."
            action={
              <Button onClick={() => setProjectModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Create project
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {recentProjectsQuery.data?.items.map((project) => {
              const pTotal = project.taskCount ?? 0;
              const pDone = project.completedTaskCount ?? 0;
              const pPct = pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0;
              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="card-surface group flex flex-col justify-between p-5 transition-colors hover:border-[var(--brand-border)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-[15.5px] font-semibold text-[var(--text)] group-hover:text-[var(--brand)] transition-colors">
                        {project.name}
                      </h3>
                    </div>
                    <div className="mt-2">
                      <ProjectStatusBadge status={project.status} />
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-[15px] text-[var(--text-muted)]">
                      {project.description || 'No description provided.'}
                    </p>
                  </div>
                  <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3.5">
                    <div className="flex items-center justify-between text-[14px] text-[var(--text-muted)]">
                      <span>{pDone}/{pTotal} tasks</span>
                      <span className="tabular-nums font-semibold text-[var(--text)]">{pPct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--brand)] transition-all"
                        style={{ width: `${pPct}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <ProjectFormModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onSubmit={async (values) => {
          await createProjectMutation.mutateAsync(values);
        }}
        loading={createProjectMutation.isPending}
      />

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
        onSubmit={async (values) => {
          if (editingTask) {
            await updateTaskMutation.mutateAsync({
              id: editingTask.id,
              payload: {
                projectId: values.projectId,
                name: values.name,
                description: values.description || null,
                priority: values.priority,
                status: values.status,
                dueDate: values.dueDate || null,
              },
            });
          } else {
            await createTaskMutation.mutateAsync(values);
          }
        }}
        projects={allProjectsForSelect.data?.items ?? []}
        loading={createTaskMutation.isPending || updateTaskMutation.isPending}
      />

      <TaskDetailPanel
        task={
          detailTask
            ? (allTasks.find((t) => t.id === detailTask.id) ?? detailTask)
            : null
        }
        isUpdating={detailTask ? pendingTaskIds.has(detailTask.id) : false}
        onClose={() => setDetailTask(null)}
        onEdit={(task) => {
          setDetailTask(null);
          setEditingTask(task);
          setTaskModalOpen(true);
        }}
        onDelete={(task) => setDeletingTask(task)}
        onUpdateField={(id, payload) => safeUpdateTask(id, payload, true)}
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={() => {
          if (deletingTask) deleteTaskMutation.mutate(deletingTask.id);
        }}
        title="Delete task?"
        description={`"${deletingTask?.name ?? ''}" will be permanently deleted.`}
        loading={deleteTaskMutation.isPending}
      />
    </div>
  );
}
