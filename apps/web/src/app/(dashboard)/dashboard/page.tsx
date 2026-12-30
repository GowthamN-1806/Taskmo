'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  Plus,
  RefreshCw,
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
import { EmptyState, Skeleton } from '@/components/ui/feedback';
import { dashboardApi } from '@/lib/api/dashboard.api';
import { projectsApi } from '@/lib/api/projects.api';
import { tasksApi } from '@/lib/api/tasks.api';
import { ApiClientError } from '@/lib/api/client';
import { formatDate } from '@/lib/utils/cn';
import type { ProjectFormValues, TaskFormValues } from '@/lib/validation/schemas';

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const summaryQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.getSummary(),
  });

  const recentProjectsQuery = useQuery({
    queryKey: ['projects', 'recent'],
    queryFn: () => projectsApi.list({ page: 1, limit: 5, sortBy: 'updatedAt', order: 'desc' }),
  });

  const allProjectsForSelect = useQuery({
    queryKey: ['projects', 'options'],
    queryFn: () => projectsApi.list({ page: 1, limit: 100, sortBy: 'name', order: 'asc' }),
  });

  const recentTasksQuery = useQuery({
    queryKey: ['tasks', 'recent'],
    queryFn: () => tasksApi.list({ page: 1, limit: 5, sortBy: 'updatedAt', order: 'desc' }),
  });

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
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to create project');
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
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to create task');
    },
  });

  const summary = summaryQuery.data;
  const completionPct =
    summary && summary.totalTasks > 0
      ? Math.round((summary.completedTasks / summary.totalTasks) * 100)
      : 0;

  const statCards = [
    {
      label: 'Total Projects',
      value: summary?.totalProjects ?? 0,
      sub: `${summary?.inProgressProjects ?? 0} in progress`,
      icon: FolderKanban,
    },
    {
      label: 'Total Tasks',
      value: summary?.totalTasks ?? 0,
      sub: `${summary?.inProgressTasks ?? 0} in progress`,
      icon: ListTodo,
    },
    {
      label: 'Completed Tasks',
      value: summary?.completedTasks ?? 0,
      sub: `${completionPct}% completion`,
      icon: CheckCircle2,
    },
    {
      label: 'Pending Tasks',
      value: summary?.pendingTasks ?? 0,
      sub: 'Awaiting start',
      icon: Clock,
    },
  ];

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
            Overview
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Track project progress and task completion across your workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setProjectModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New project
          </Button>
          <Button
            size="sm"
            onClick={() => setTaskModalOpen(true)}
            disabled={(allProjectsForSelect.data?.items.length ?? 0) === 0}
          >
            <Plus className="h-3.5 w-3.5" />
            New task
          </Button>
        </div>
      </div>

      {/* Error Banner */}
      {summaryQuery.isError && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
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

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryQuery.isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="mt-3 h-7 w-16" />
                <Skeleton className="mt-2 h-3 w-28" />
              </div>
            ))
          : statCards.map(({ label, value, sub, icon: Icon }) => (
              <div
                key={label}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
                  <Icon className="h-4 w-4 text-[var(--text-subtle)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text)]">
                  {value}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{sub}</p>
              </div>
            ))}
      </div>

      {/* Completion Bar */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--text)]">Overall task completion</span>
          <span className="text-[var(--text-muted)]">
            {summary ? `${summary.completedTasks} of ${summary.totalTasks} completed (${completionPct}%)` : '—'}
          </span>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {/* Recent Projects & Tasks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Projects */}
        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <h3 className="text-sm font-semibold text-[var(--text)]">Recent projects</h3>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {recentProjectsQuery.isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (recentProjectsQuery.data?.items.length ?? 0) === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={<FolderKanban className="h-4 w-4" />}
                  title="No projects yet"
                  description="Create your first project to begin organizing tasks."
                  action={
                    <Button size="sm" onClick={() => setProjectModalOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      Create project
                    </Button>
                  }
                />
              </div>
            ) : (
              recentProjectsQuery.data?.items.map((project) => (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--surface-subtle)]/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text)]">
                      {project.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {project.completedTaskCount ?? 0} / {project.taskCount ?? 0} tasks completed
                    </p>
                  </div>
                  <ProjectStatusBadge status={project.status} />
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Recent Tasks */}
        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <h3 className="text-sm font-semibold text-[var(--text)]">Recent tasks</h3>
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {recentTasksQuery.isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (recentTasksQuery.data?.items.length ?? 0) === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={<ListTodo className="h-4 w-4" />}
                  title="No tasks yet"
                  description="Add tasks inside a project to track due dates and priorities."
                />
              </div>
            ) : (
              recentTasksQuery.data?.items.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text)]">
                      {task.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {task.project?.name ?? 'Project'} · Due {formatDate(task.dueDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <TaskPriorityBadge priority={task.priority} />
                    <TaskStatusBadge status={task.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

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
        onClose={() => setTaskModalOpen(false)}
        onSubmit={async (values) => {
          await createTaskMutation.mutateAsync(values);
        }}
        projects={allProjectsForSelect.data?.items ?? []}
        loading={createTaskMutation.isPending}
      />
    </div>
  );
}
