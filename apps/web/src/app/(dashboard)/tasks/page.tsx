'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TaskPriority,
  TaskStatus,
  type SortOrder,
  type TaskItem,
} from '@taskflow/shared';
import {
  CheckCircle2,
  Circle,
  Columns3,
  List,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { TaskDetailPanel } from '@/components/tasks/task-detail-panel';
import { TaskFormModal } from '@/components/tasks/task-form-modal';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, Pagination, Skeleton } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';
import { ApiClientError } from '@/lib/api/client';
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
import { cn, formatDate, isOverdue } from '@/lib/utils/cn';
import type { TaskFormValues } from '@/lib/validation/schemas';

const KANBAN_COLUMNS: { status: TaskStatus; label: string; dot: string }[] = [
  { status: TaskStatus.PENDING, label: 'Pending', dot: 'bg-slate-400' },
  { status: TaskStatus.IN_PROGRESS, label: 'In Progress', dot: 'bg-[var(--brand)]' },
  { status: TaskStatus.COMPLETED, label: 'Completed', dot: 'bg-emerald-500' },
];

const VALID_STATUSES = new Set<string>(Object.values(TaskStatus));
const VALID_PRIORITIES = new Set<string>(Object.values(TaskPriority));

function TasksPageContent() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Initialize filter state from URL so refreshes and back-navigation preserve selections.
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const [projectId, setProjectId] = useState(() => searchParams.get('projectId') ?? '');
  const [status, setStatus] = useState<TaskStatus | ''>(() => {
    const raw = searchParams.get('status') ?? '';
    return VALID_STATUSES.has(raw) ? (raw as TaskStatus) : '';
  });
  const [priority, setPriority] = useState<TaskPriority | ''>(() => {
    const raw = searchParams.get('priority') ?? '';
    return VALID_PRIORITIES.has(raw) ? (raw as TaskPriority) : '';
  });
  const [dueDateFrom, setDueDateFrom] = useState(() => searchParams.get('dueDateFrom') ?? '');
  const [dueDateTo, setDueDateTo] = useState(() => searchParams.get('dueDateTo') ?? '');
  const [sortBy, setSortBy] = useState<'createdAt' | 'dueDate' | 'priority' | 'status' | 'name'>('createdAt');
  const [order, setOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(() => {
    const raw = Number(searchParams.get('page') ?? '1');
    return Number.isInteger(raw) && raw > 0 ? raw : 1;
  });
  const [viewMode, setViewMode] = useState<'list' | 'board'>(() =>
    searchParams.get('view') === 'board' ? 'board' : 'list',
  );
  const limit = viewMode === 'board' ? 100 : 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [deleting, setDeleting] = useState<TaskItem | null>(null);
  const [detailTask, setDetailTask] = useState<TaskItem | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const debouncedSearch = useDebounce(search, 300);

  // Sync controlled filter state back to URL query string cleanly.
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    if (priority) params.set('priority', priority);
    if (dueDateFrom) params.set('dueDateFrom', dueDateFrom);
    if (dueDateTo) params.set('dueDateTo', dueDateTo);
    if (viewMode === 'board') params.set('view', 'board');
    if (viewMode === 'list' && page > 1) params.set('page', String(page));

    const nextQs = params.toString();
    const currentQs = searchParams.toString();
    if (nextQs !== currentQs) {
      router.replace(nextQs ? `${pathname}?${nextQs}` : pathname, { scroll: false });
    }
  }, [
    debouncedSearch,
    projectId,
    status,
    priority,
    dueDateFrom,
    dueDateTo,
    viewMode,
    page,
    pathname,
    router,
    searchParams,
  ]);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects.options,
    queryFn: () =>
      projectsApi.list({ page: 1, limit: 100, sortBy: 'name', order: 'asc' }),
  });

  const tasksQuery = useQuery({
    queryKey: [
      'tasks',
      {
        search: debouncedSearch,
        projectId,
        status,
        priority,
        dueDateFrom,
        dueDateTo,
        sortBy,
        order,
        page: viewMode === 'board' ? 1 : page,
        limit,
      },
    ],
    queryFn: () =>
      tasksApi.list({
        search: debouncedSearch,
        projectId: projectId || undefined,
        status: status || undefined,
        priority,
        dueDateFrom: dueDateFrom || undefined,
        dueDateTo: dueDateTo || undefined,
        sortBy,
        order,
        page: viewMode === 'board' ? 1 : page,
        limit,
      }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  };

  const createMutation = useMutation({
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
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to create task');
    },
  });

  const updateMutation = useMutation<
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
      setEditing(null);
      setModalOpen(false);
    },
    onError: (err, _vars, ctx) => {
      restoreTaskUpdateSnapshot(queryClient, ctx?.snapshot);
      if (ctx?.previousDetail !== undefined) setDetailTask(ctx.previousDetail);
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to update task');
    },
    onSettled: (_data, _err, vars) => {
      pendingRef.current.delete(vars.id);
      setPendingTaskIds(new Set(pendingRef.current));
      if (pendingRef.current.size === 0) {
        invalidate();
      }
    },
  });

  const safeUpdateTask = (
    id: string,
    payload: Parameters<typeof tasksApi.update>[1],
    silent = true,
  ) => {
    if (pendingRef.current.has(id)) return;
    updateMutation.mutate({ id, payload, silent });
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: (_res, id) => {
      toast.success('Task deleted');
      setDeleting(null);
      if (detailTask?.id === id) setDetailTask(null);
      invalidate();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to delete task');
    },
  });

  const hasFilters = Boolean(search || projectId || status || priority || dueDateFrom || dueDateTo);
  const clearFilters = () => {
    setSearch('');
    setProjectId('');
    setStatus('');
    setPriority('');
    setDueDateFrom('');
    setDueDateTo('');
    setPage(1);
  };

  const projects = projectsQuery.data?.items ?? [];
  const items = tasksQuery.data?.items ?? [];
  const meta = tasksQuery.data?.meta;

  const visibleColumns = status
    ? KANBAN_COLUMNS.filter((c) => c.status === status)
    : KANBAN_COLUMNS;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[var(--text)] sm:text-[30px]">
            Tasks
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-muted)]">
            {meta ? `${meta.total} ${meta.total === 1 ? 'task' : 'tasks'} across your workspace.` : 'Filter, prioritize, and update tasks across all projects.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {/* List / Kanban Toggle */}
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-xs)]">
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[15px] font-medium transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
              )}
            >
              <List className="h-4 w-4" />
              List
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'board'}
              onClick={() => setViewMode('board')}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[15px] font-medium transition-colors cursor-pointer',
                viewMode === 'board'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
              )}
            >
              <Columns3 className="h-4 w-4" />
              Board
            </button>
          </div>
          <Button
            disabled={projects.length === 0}
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New task
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="card-surface space-y-3.5 p-4">
        {/* High-contrast segmented status chips */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick status filter">
          {[
            { value: '' as const, label: 'All statuses' },
            { value: TaskStatus.PENDING, label: TASK_STATUS_LABELS[TaskStatus.PENDING] },
            { value: TaskStatus.IN_PROGRESS, label: TASK_STATUS_LABELS[TaskStatus.IN_PROGRESS] },
            { value: TaskStatus.COMPLETED, label: TASK_STATUS_LABELS[TaskStatus.COMPLETED] },
          ].map((opt) => {
            const active = status === opt.value;
            return (
              <button
                key={opt.value || 'ALL'}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStatus(opt.value);
                  setPage(1);
                }}
                className={cn(
                  'inline-flex h-9 items-center rounded-full border px-3.5 text-[14px] font-semibold transition-colors cursor-pointer',
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--shadow-xs)]'
                    : 'border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]',
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
            <Input
              placeholder="Search tasks by name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-10"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <Select
              aria-label="Filter by project"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setPage(1);
              }}
              className="sm:w-44"
            >
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter by priority"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value as TaskPriority | '');
                setPage(1);
              }}
              className="sm:w-40"
            >
              <option value="">All priorities</option>
              {Object.values(TaskPriority).map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_LABELS[p]}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Sort tasks"
              value={`${sortBy}:${order}`}
              onChange={(e) => {
                const [field, dir] = e.target.value.split(':');
                setSortBy(field as typeof sortBy);
                setOrder(dir as SortOrder);
                setPage(1);
              }}
              className="sm:w-44"
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="dueDate:asc">Due soonest</option>
              <option value="dueDate:desc">Due latest</option>
              <option value="priority:desc">Priority</option>
              <option value="name:asc">Name (A–Z)</option>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] pt-3.5">
          <div className="flex flex-wrap items-center gap-2.5 text-[15px] text-[var(--text-muted)]">
            <span className="font-medium">Due range</span>
            <Input
              type="date"
              aria-label="Due date from"
              value={dueDateFrom}
              onChange={(e) => {
                setDueDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-9 w-40 text-[15px]"
            />
            <span>→</span>
            <Input
              type="date"
              aria-label="Due date to"
              value={dueDateTo}
              onChange={(e) => {
                setDueDateTo(e.target.value);
                setPage(1);
              }}
              className="h-9 w-40 text-[15px]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasFilters ? (
              <>
                {search && (
                  <button
                    type="button"
                    onClick={() => { setSearch(''); setPage(1); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-1 text-[14px] font-medium text-[var(--brand)] cursor-pointer"
                  >
                    Search: &ldquo;{search}&rdquo; <X className="h-3 w-3" />
                  </button>
                )}
                {projectId && (
                  <button
                    type="button"
                    onClick={() => { setProjectId(''); setPage(1); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-1 text-[14px] font-medium text-[var(--brand)] cursor-pointer"
                  >
                    Project: {projects.find((p) => p.id === projectId)?.name ?? 'Selected'} <X className="h-3 w-3" />
                  </button>
                )}
                {status && (
                  <button
                    type="button"
                    onClick={() => { setStatus(''); setPage(1); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-1 text-[14px] font-medium text-[var(--brand)] cursor-pointer"
                  >
                    Status: {TASK_STATUS_LABELS[status]} <X className="h-3 w-3" />
                  </button>
                )}
                {priority && (
                  <button
                    type="button"
                    onClick={() => { setPriority(''); setPage(1); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-1 text-[14px] font-medium text-[var(--brand)] cursor-pointer"
                  >
                    Priority: {TASK_PRIORITY_LABELS[priority]} <X className="h-3 w-3" />
                  </button>
                )}
                {dueDateFrom && (
                  <button
                    type="button"
                    onClick={() => { setDueDateFrom(''); setPage(1); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-1 text-[14px] font-medium text-[var(--brand)] cursor-pointer"
                  >
                    From: {dueDateFrom} <X className="h-3 w-3" />
                  </button>
                )}
                {dueDateTo && (
                  <button
                    type="button"
                    onClick={() => { setDueDateTo(''); setPage(1); }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-1 text-[14px] font-medium text-[var(--brand)] cursor-pointer"
                  >
                    To: {dueDateTo} <X className="h-3 w-3" />
                  </button>
                )}
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Clear all
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {tasksQuery.isError && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-[14px] text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          <span>
            {tasksQuery.error instanceof ApiClientError
              ? tasksQuery.error.message
              : 'Failed to load tasks.'}
          </span>
          <Button variant="secondary" size="sm" onClick={() => void tasksQuery.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {/* Loading / Empty / List / Board */}
      {tasksQuery.isLoading ? (
        <div className="card-surface space-y-3 p-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ListTodo className="h-5 w-5" />}
          title={hasFilters ? 'No matching tasks' : 'No tasks yet'}
          description={
            projects.length === 0
              ? 'Create a project first before adding tasks.'
              : hasFilters
                ? 'Try clearing or adjusting your active filters.'
                : 'Create your first task to start tracking progress.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : projects.length > 0 ? (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                New task
              </Button>
            ) : (
              <Link href="/projects">
                <Button variant="secondary">Go to projects</Button>
              </Link>
            )
          }
        />
      ) : viewMode === 'board' ? (
        <div
          className={cn(
            'grid grid-cols-1 gap-5',
            visibleColumns.length === 1 ? 'lg:grid-cols-1 max-w-xl' : 'lg:grid-cols-3',
          )}
        >
          {visibleColumns.map((col) => {
            const colTasks = items.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3.5"
              >
                <div className="mb-3 flex items-center justify-between px-1.5">
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 rounded-full', col.dot)} />
                    <h2 className="text-[14.5px] font-semibold text-[var(--text)]">
                      {col.label}
                    </h2>
                  </div>
                  <span className="tabular-nums rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[14px] font-semibold text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colTasks.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border)] px-4 py-6 text-center text-[15px] text-[var(--text-muted)]">
                      No tasks
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const overdue = isOverdue(task.dueDate, task.status);
                      const isUpdating = pendingTaskIds.has(task.id);
                      return (
                        <div
                          key={task.id}
                          className="card-surface space-y-3 p-4 transition-colors hover:border-[var(--border-strong)]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[14.5px] font-semibold leading-snug text-[var(--text)]">
                              {task.name}
                            </p>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                aria-label={`Edit ${task.name}`}
                                onClick={() => {
                                  setEditing(task);
                                  setModalOpen(true);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 hover:text-red-600 dark:hover:text-red-400"
                                aria-label={`Delete ${task.name}`}
                                onClick={() => setDeleting(task)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>

                          {task.project && (
                            <p className="text-[14px] font-medium text-[var(--text-muted)]">
                              {task.project.name}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <TaskPriorityBadge priority={task.priority} />
                            <span
                              className={cn(
                                'tabular-nums text-[14px]',
                                overdue
                                  ? 'font-medium text-red-600 dark:text-red-400'
                                  : 'text-[var(--text-muted)]',
                              )}
                            >
                              {formatDate(task.dueDate)}
                              {overdue ? ' · Overdue' : ''}
                            </span>
                          </div>

                          {/* Real status change selector persisted via PUT /api/tasks/:id */}
                          <div className="border-t border-[var(--border-subtle)] pt-2.5">
                            <Select
                              disabled={isUpdating}
                              aria-label={`Move ${task.name} to status`}
                              value={task.status}
                              onChange={(e) =>
                                safeUpdateTask(task.id, {
                                  status: e.target.value as TaskStatus,
                                })
                              }
                              className="h-8 text-[14px]"
                            >
                              {Object.values(TaskStatus).map((s) => (
                                <option key={s} value={s}>
                                  Move to: {TASK_STATUS_LABELS[s]}
                                </option>
                              ))}
                            </Select>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-hover)] text-[14px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <tr>
                  <th className="px-6 py-3.5">Task</th>
                  <th className="hidden px-4 py-3.5 md:table-cell">Project</th>
                  <th className="px-4 py-3.5">Priority</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="hidden px-4 py-3.5 sm:table-cell">Due date</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((task) => {
                  const completed = task.status === TaskStatus.COMPLETED;
                  const overdue = isOverdue(task.dueDate, task.status);
                  const isUpdating = pendingTaskIds.has(task.id);
                  return (
                    <tr
                      key={task.id}
                      className="min-h-[58px] transition-colors hover:bg-[var(--surface-hover)]"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            disabled={isUpdating}
                            aria-busy={isUpdating}
                            aria-pressed={completed}
                            aria-label={completed ? 'Mark as pending' : 'Mark as completed'}
                            onClick={() =>
                              safeUpdateTask(task.id, {
                                status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
                              })
                            }
                            className="mt-0.5 shrink-0 text-[var(--text-subtle)] transition-colors hover:text-[var(--brand)] disabled:opacity-60 cursor-pointer disabled:cursor-wait"
                          >
                            {completed ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                            ) : (
                              <Circle className="h-5 w-5" />
                            )}
                          </button>
                          <div className="min-w-0 max-w-sm">
                            <button
                              type="button"
                              onClick={() => setDetailTask(task)}
                              className="text-left cursor-pointer"
                            >
                              <p
                                className={cn(
                                  'truncate font-medium text-[var(--text)] hover:text-[var(--brand)] transition-colors',
                                  completed && 'line-through text-[var(--text-muted)]',
                                )}
                              >
                                {task.name}
                              </p>
                            </button>
                            {task.description && (
                              <p className="mt-0.5 truncate text-[15px] text-[var(--text-muted)]">
                                {task.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-4 py-4 text-[15px] md:table-cell">
                        {task.project ? (
                          <Link
                            href={`/projects/${task.project.id}`}
                            className="inline-flex max-w-[190px] truncate rounded-md bg-[var(--surface-subtle)] px-2.5 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--brand)]"
                          >
                            {task.project.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <TaskPriorityBadge priority={task.priority} />
                      </td>
                      <td className="px-4 py-4">
                        <TaskStatusBadge status={task.status} />
                      </td>
                      <td className="hidden px-4 py-4 text-[15px] sm:table-cell whitespace-nowrap">
                        <span
                          className={cn(
                            'tabular-nums',
                            overdue
                              ? 'rounded-full bg-red-50 px-2.5 py-1 text-[14px] font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              : 'text-[var(--text-muted)]',
                          )}
                        >
                          {formatDate(task.dueDate)}
                          {overdue ? ' · Overdue' : ''}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${task.name}`}
                            title="Edit task"
                            onClick={() => {
                              setEditing(task);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${task.name}`}
                            title="Delete task"
                            onClick={() => setDeleting(task)}
                            className="hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {meta && (
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={meta.limit}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      <TaskFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        projects={projects}
        task={editing}
        loading={createMutation.isPending || updateMutation.isPending}
        onSubmit={async (values) => {
          if (editing) {
            await updateMutation.mutateAsync({
              id: editing.id,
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
            await createMutation.mutateAsync(values);
          }
        }}
      />

      <TaskDetailPanel
        task={detailTask}
        isUpdating={detailTask ? pendingTaskIds.has(detailTask.id) : false}
        onClose={() => setDetailTask(null)}
        onEdit={(task) => {
          setDetailTask(null);
          setEditing(task);
          setModalOpen(true);
        }}
        onDelete={(task) => {
          setDeleting(task);
        }}
        onUpdateField={(id, payload) => safeUpdateTask(id, payload, true)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteMutation.mutate(deleting.id);
        }}
        title="Delete task?"
        description={`"${deleting?.name ?? ''}" will be permanently deleted.`}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="card-surface space-y-3 p-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      }
    >
      <TasksPageContent />
    </Suspense>
  );
}
