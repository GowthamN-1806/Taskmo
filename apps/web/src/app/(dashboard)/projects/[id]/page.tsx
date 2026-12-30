'use client';

import { useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { TaskStatus, type TaskItem } from '@taskflow/shared';
import {
  Calendar,
  CheckCircle2,
  Circle,
  ListTodo,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ProjectFormModal } from '@/components/projects/project-form-modal';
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
import type { ProjectFormValues, TaskFormValues } from '@/lib/validation/schemas';

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskItem | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const projectQuery = useQuery({
    queryKey: queryKeys.projects.detail(projectId),
    queryFn: () => projectsApi.getById(projectId),
  });

  const tasksQuery = useQuery({
    queryKey: queryKeys.tasks.list({ projectId, limit: 100 }),
    queryFn: () =>
      tasksApi.list({
        projectId,
        page: 1,
        limit: 100,
        sortBy: 'createdAt',
        order: 'desc',
      }),
  });

  const projectsListQuery = useQuery({
    queryKey: queryKeys.projects.options,
    queryFn: () =>
      projectsApi.list({ page: 1, limit: 100, sortBy: 'name', order: 'asc' }),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  };

  const updateProjectMutation = useMutation({
    mutationFn: (values: ProjectFormValues) =>
      projectsApi.update(projectId, {
        name: values.name,
        description: values.description || null,
        status: values.status,
        startDate: values.startDate || null,
        endDate: values.endDate || null,
      }),
    onSuccess: () => {
      toast.success('Project updated');
      setEditProjectOpen(false);
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to update project');
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: () => projectsApi.remove(projectId),
    onSuccess: () => {
      toast.success('Project deleted');
      invalidateAll();
      router.replace('/projects');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to delete project');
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
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to create task');
    },
  });

  const updateTaskMutation = useMutation<
    TaskItem,
    unknown,
    { id: string; payload: Parameters<typeof tasksApi.update>[1] },
    { snapshot: TaskUpdateSnapshot }
  >({
    mutationFn: ({ id, payload }) => tasksApi.update(id, payload),
    onMutate: async ({ id, payload }) => {
      pendingRef.current.add(id);
      setPendingTaskIds(new Set(pendingRef.current));
      const previousTask = findTaskInCaches(queryClient, id);
      const snapshot = await applyOptimisticTaskUpdate(queryClient, id, previousTask, payload);
      return { snapshot };
    },
    onSuccess: (updated) => {
      replaceTaskInCaches(queryClient, updated);
      setTaskModalOpen(false);
      setEditingTask(null);
    },
    onError: (err, _vars, ctx) => {
      restoreTaskUpdateSnapshot(queryClient, ctx?.snapshot);
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to update task');
    },
    onSettled: (_data, _err, vars) => {
      pendingRef.current.delete(vars.id);
      setPendingTaskIds(new Set(pendingRef.current));
      if (pendingRef.current.size === 0) {
        invalidateAll();
      }
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: () => {
      toast.success('Task deleted');
      setDeletingTask(null);
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to delete task');
    },
  });

  if (projectQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <EmptyState
        icon={<ListTodo className="h-4 w-4" />}
        title="Project not found"
        description="This project may have been deleted or you do not have access to it."
        action={
          <Button variant="secondary" size="sm" onClick={() => router.replace('/projects')}>
            Back to projects
          </Button>
        }
      />
    );
  }

  const project = projectQuery.data;
  const tasks = tasksQuery.data?.items ?? [];
  const totalCount = project.taskCount ?? tasks.length;
  const completedCount =
    project.completedTaskCount ??
    tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
  const inProgressCount = tasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length;
  const pendingCount = Math.max(0, totalCount - completedCount);
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="card-surface p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">
                {project.name}
              </h2>
              <ProjectStatusBadge status={project.status} />
            </div>
            {project.description && (
              <p className="max-w-2xl text-[15px] leading-relaxed text-[var(--text-muted)]">
                {project.description}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-[14px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(project.startDate)} → {formatDate(project.endDate)}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditProjectOpen(true)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeleteProjectOpen(true)}
              className="hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>

        {/* Mini KPI Strip + Bar */}
        <div className="mt-5 border-t border-[var(--border-subtle)] pt-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-[14px] font-medium text-[var(--text-muted)]">Total tasks</p>
              <p className="tabular-nums mt-0.5 text-lg font-semibold text-[var(--text)]">{totalCount}</p>
            </div>
            <div>
              <p className="text-[14px] font-medium text-[var(--text-muted)]">Completed</p>
              <p className="tabular-nums mt-0.5 text-lg font-semibold text-emerald-600 dark:text-emerald-400">{completedCount}</p>
            </div>
            <div>
              <p className="text-[14px] font-medium text-[var(--text-muted)]">In progress</p>
              <p className="tabular-nums mt-0.5 text-lg font-semibold text-indigo-600 dark:text-indigo-400">{inProgressCount}</p>
            </div>
            <div>
              <p className="text-[14px] font-medium text-[var(--text-muted)]">Remaining</p>
              <p className="tabular-nums mt-0.5 text-lg font-semibold text-[var(--text)]">{pendingCount}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--brand)] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="tabular-nums text-[14px] font-medium text-[var(--text-muted)]">
              {pct}%
            </span>
          </div>
        </div>
      </div>

      {/* Associated Tasks */}
      <section className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div>
            <h3 className="text-[15px] font-semibold text-[var(--text)]">Tasks</h3>
            <p className="text-[14px] text-[var(--text-muted)]">
              {totalCount} {totalCount === 1 ? 'task' : 'tasks'} in this project
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add task
          </Button>
        </div>

        {tasksQuery.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : tasks.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ListTodo className="h-4 w-4" />}
              title="No tasks in this project"
              description="Add your first task to start making progress."
              action={
                <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add task
                </Button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {tasks.map((task) => {
              const completed = task.status === TaskStatus.COMPLETED;
              const overdue = isOverdue(task.dueDate, task.status);
              return (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-[var(--surface-hover)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      disabled={pendingTaskIds.has(task.id)}
                      aria-busy={pendingTaskIds.has(task.id)}
                      aria-pressed={completed}
                      aria-label={completed ? 'Mark as pending' : 'Mark as completed'}
                      onClick={() => {
                        if (pendingRef.current.has(task.id)) return;
                        updateTaskMutation.mutate({
                          id: task.id,
                          payload: {
                            status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
                          },
                        });
                      }}
                      className="mt-0.5 shrink-0 text-[var(--text-subtle)] transition-colors hover:text-[var(--text)] disabled:opacity-60 cursor-pointer disabled:cursor-wait"
                    >
                      {completed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'truncate text-[15px] font-medium text-[var(--text)]',
                          completed && 'line-through text-[var(--text-muted)]',
                        )}
                      >
                        {task.name}
                      </p>
                      <p
                        className={cn(
                          'mt-0.5 text-[14px] text-[var(--text-muted)]',
                          overdue && 'font-medium text-red-600 dark:text-red-400',
                        )}
                      >
                        Due {formatDate(task.dueDate)}
                        {overdue ? ' · Overdue' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 pl-7 sm:pl-0">
                    <TaskPriorityBadge priority={task.priority} />
                    <TaskStatusBadge status={task.status} />
                    <div className="flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${task.name}`}
                        onClick={() => {
                          setEditingTask(task);
                          setTaskModalOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${task.name}`}
                        onClick={() => setDeletingTask(task)}
                        className="hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ProjectFormModal
        open={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        project={project}
        loading={updateProjectMutation.isPending}
        onSubmit={async (values) => {
          await updateProjectMutation.mutateAsync(values);
        }}
      />

      <ConfirmDialog
        open={deleteProjectOpen}
        onClose={() => setDeleteProjectOpen(false)}
        onConfirm={() => deleteProjectMutation.mutate()}
        title="Delete project?"
        description={`"${project.name}" and all tasks inside it will be permanently deleted.`}
        loading={deleteProjectMutation.isPending}
      />

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        projects={projectsListQuery.data?.items ?? [project]}
        defaultProjectId={projectId}
        task={editingTask}
        loading={createTaskMutation.isPending || updateTaskMutation.isPending}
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
            toast.success('Task updated');
          } else {
            await createTaskMutation.mutateAsync(values);
          }
        }}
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
