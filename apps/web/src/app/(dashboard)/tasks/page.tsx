'use client';

import { useState } from 'react';
import Link from 'next/link';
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
  ListTodo,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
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
import { cn, formatDate, isOverdue } from '@/lib/utils/cn';
import type { TaskFormValues } from '@/lib/validation/schemas';

export default function TasksPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [priority, setPriority] = useState<TaskPriority | ''>('');
  const [dueDateFrom, setDueDateFrom] = useState('');
  const [dueDateTo, setDueDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'dueDate' | 'priority' | 'status' | 'name'>('createdAt');
  const [order, setOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [deleting, setDeleting] = useState<TaskItem | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const projectsQuery = useQuery({
    queryKey: ['projects', 'options'],
    queryFn: () => projectsApi.list({ page: 1, limit: 100, sortBy: 'name', order: 'asc' }),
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
        page,
        limit,
      },
    ],
    queryFn: () =>
      tasksApi.list({
        search: debouncedSearch,
        projectId: projectId || undefined,
        status,
        priority,
        dueDateFrom: dueDateFrom || undefined,
        dueDateTo: dueDateTo || undefined,
        sortBy,
        order,
        page,
        limit,
      }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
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

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
      silent = false,
    }: {
      id: string;
      payload: Parameters<typeof tasksApi.update>[1];
      silent?: boolean;
    }) => tasksApi.update(id, payload).then((res) => ({ res, silent })),
    onSuccess: ({ silent }) => {
      if (!silent) toast.success('Task updated');
      setEditing(null);
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to update task');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: () => {
      toast.success('Task deleted');
      setDeleting(null);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
            Tasks
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Filter, prioritize, and update tasks across all your projects.
          </p>
        </div>
        <Button
          size="sm"
          disabled={projects.length === 0}
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          New task
        </Button>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
            <Input
              placeholder="Search tasks by name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-8"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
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
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as TaskStatus | '');
                setPage(1);
              }}
              className="sm:w-36"
            >
              <option value="">All statuses</option>
              {Object.values(TaskStatus).map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_LABELS[s]}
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
              className="sm:w-36"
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
              className="sm:w-40"
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="dueDate:asc">Due soonest</option>
              <option value="dueDate:desc">Due latest</option>
              <option value="priority:desc">Priority</option>
              <option value="name:asc">Name (A–Z)</option>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>Due date:</span>
            <Input
              type="date"
              aria-label="Due date from"
              value={dueDateFrom}
              onChange={(e) => {
                setDueDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-8 w-36 text-xs"
            />
            <span>to</span>
            <Input
              type="date"
              aria-label="Due date to"
              value={dueDateTo}
              onChange={(e) => {
                setDueDateTo(e.target.value);
                setPage(1);
              }}
              className="h-8 w-36 text-xs"
            />
          </div>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {tasksQuery.isError && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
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

      {/* Tasks Table */}
      <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        {tasksQuery.isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ListTodo className="h-4 w-4" />}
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
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : projects.length > 0 ? (
                  <Button size="sm" onClick={() => setModalOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    New task
                  </Button>
                ) : (
                  <Link href="/projects">
                    <Button variant="secondary" size="sm">
                      Go to projects
                    </Button>
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/50 text-xs font-medium text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Task</th>
                    <th className="hidden px-4 py-2.5 md:table-cell">Project</th>
                    <th className="px-4 py-2.5">Priority</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="hidden px-4 py-2.5 sm:table-cell">Due date</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {items.map((task) => {
                    const completed = task.status === TaskStatus.COMPLETED;
                    const overdue = isOverdue(task.dueDate, task.status);
                    return (
                      <tr
                        key={task.id}
                        className="transition-colors hover:bg-[var(--surface-subtle)]/40"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              aria-label={completed ? 'Mark as pending' : 'Mark as completed'}
                              onClick={() =>
                                updateMutation.mutate({
                                  id: task.id,
                                  payload: {
                                    status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
                                  },
                                  silent: true,
                                })
                              }
                              className="mt-0.5 shrink-0 text-[var(--text-muted)] hover:text-[var(--text)]"
                            >
                              {completed ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Circle className="h-4 w-4" />
                              )}
                            </button>
                            <div className="min-w-0 max-w-xs">
                              <p
                                className={cn(
                                  'truncate font-medium text-[var(--text)]',
                                  completed && 'line-through text-[var(--text-muted)]',
                                )}
                              >
                                {task.name}
                              </p>
                              {task.description && (
                                <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                                  {task.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-4 py-3 text-xs md:table-cell">
                          {task.project ? (
                            <Link
                              href={`/projects/${task.project.id}`}
                              className="text-[var(--text-muted)] hover:text-[var(--text)] hover:underline underline-offset-4"
                            >
                              {task.project.name}
                            </Link>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <TaskPriorityBadge priority={task.priority} />
                        </td>
                        <td className="px-4 py-3">
                          <TaskStatusBadge status={task.status} />
                        </td>
                        <td
                          className={cn(
                            'hidden px-4 py-3 text-xs text-[var(--text-muted)] sm:table-cell whitespace-nowrap',
                            overdue && 'text-red-600 dark:text-red-400 font-medium',
                          )}
                        >
                          {formatDate(task.dueDate)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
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
                              aria-label={`Delete ${task.name}`}
                              onClick={() => setDeleting(task)}
                              className="hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
          </>
        )}
      </div>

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
