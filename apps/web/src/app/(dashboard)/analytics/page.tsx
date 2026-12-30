'use client';

import { useQuery } from '@tanstack/react-query';
import { TaskPriority, TaskStatus } from '@taskflow/shared';
import { CheckCircle2, Clock, FolderKanban, ListTodo } from 'lucide-react';
import { Skeleton } from '@/components/ui/feedback';
import { dashboardApi } from '@/lib/api/dashboard.api';
import { projectsApi } from '@/lib/api/projects.api';
import { tasksApi } from '@/lib/api/tasks.api';

export default function AnalyticsPage() {
  const summaryQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.getSummary(),
  });

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'analytics'],
    queryFn: () => tasksApi.list({ page: 1, limit: 100 }),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'analytics'],
    queryFn: () => projectsApi.list({ page: 1, limit: 100, sortBy: 'name', order: 'asc' }),
  });

  const summary = summaryQuery.data;
  const tasks = tasksQuery.data?.items ?? [];
  const projects = projectsQuery.data?.items ?? [];

  const total = summary?.totalTasks ?? 0;
  const completed = summary?.completedTasks ?? 0;
  const inProgress = summary?.inProgressTasks ?? 0;
  const pending = summary?.pendingTasks ?? 0;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const highCount = tasks.filter((t) => t.priority === TaskPriority.HIGH).length;
  const medCount = tasks.filter((t) => t.priority === TaskPriority.MEDIUM).length;
  const lowCount = tasks.filter((t) => t.priority === TaskPriority.LOW).length;
  const maxPriority = Math.max(1, highCount, medCount, lowCount);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] font-bold leading-tight tracking-tight text-[var(--text)]">
          Analytics
        </h1>
        <p className="mt-1 text-[16px] text-[var(--text-muted)]">
          Live productivity metrics computed directly from your workspace data.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {summaryQuery.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card-surface p-6">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-4 h-9 w-16" />
            </div>
          ))
        ) : (
          [
            { label: 'Completion Rate', value: `${pct}%`, icon: CheckCircle2 },
            { label: 'Total Tasks', value: total, icon: ListTodo },
            { label: 'Active Projects', value: summary?.inProgressProjects ?? 0, icon: FolderKanban },
            { label: 'Pending Tasks', value: pending, icon: Clock },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="card-surface p-6">
              <div className="flex items-center justify-between">
                <span className="text-[15px] font-medium text-[var(--text-muted)]">
                  {label}
                </span>
                <Icon className="h-5 w-5 text-[var(--brand)]" />
              </div>
              <p className="tabular-nums mt-3 text-[36px] font-bold tracking-tight text-[var(--text)]">
                {value}
              </p>
            </div>
          ))
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Status Distribution */}
        <section className="card-surface p-6">
          <h2 className="text-[20px] font-semibold text-[var(--text)]">
            Status breakdown
          </h2>
          <p className="mt-1 text-[14px] text-[var(--text-muted)]">
            Distribution of all tasks across workflow stages.
          </p>
          <div className="mt-6 space-y-5">
            {[
              { label: 'Completed', count: completed, color: 'bg-[var(--brand)]', status: TaskStatus.COMPLETED },
              { label: 'In Progress', count: inProgress, color: 'bg-[var(--olive)]', status: TaskStatus.IN_PROGRESS },
              { label: 'Pending', count: pending, color: 'bg-[var(--text-subtle)]', status: TaskStatus.PENDING },
            ].map((row) => {
              const rowPct = total > 0 ? Math.round((row.count / total) * 100) : 0;
              return (
                <div key={row.status} className="space-y-2">
                  <div className="flex items-center justify-between text-[15px]">
                    <span className="font-medium text-[var(--text)]">{row.label}</span>
                    <span className="tabular-nums text-[var(--text-muted)]">
                      {row.count} ({rowPct}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    <div
                      className={`h-full rounded-full ${row.color} transition-all`}
                      style={{ width: `${rowPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Priority Distribution */}
        <section className="card-surface p-6">
          <h2 className="text-[20px] font-semibold text-[var(--text)]">
            Priority breakdown
          </h2>
          <p className="mt-1 text-[14px] text-[var(--text-muted)]">
            Count of tasks by urgency level.
          </p>
          <div className="mt-6 space-y-5">
            {[
              { label: 'High Priority', count: highCount, color: 'bg-red-500' },
              { label: 'Medium Priority', count: medCount, color: 'bg-amber-500' },
              { label: 'Low Priority', count: lowCount, color: 'bg-emerald-500' },
            ].map((row) => (
              <div key={row.label} className="space-y-2">
                <div className="flex items-center justify-between text-[15px]">
                  <span className="font-medium text-[var(--text)]">{row.label}</span>
                  <span className="tabular-nums font-semibold text-[var(--text)]">
                    {row.count}
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className={`h-full rounded-full ${row.color} transition-all`}
                    style={{ width: `${Math.round((row.count / maxPriority) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Project Completion Table */}
      <section className="card-surface p-6">
        <h2 className="text-[20px] font-semibold text-[var(--text)]">
          Completion by project
        </h2>
        <div className="mt-5 space-y-4">
          {projects.length === 0 ? (
            <p className="text-[14px] text-[var(--text-muted)]">No projects yet.</p>
          ) : (
            projects.map((p) => {
              const pTotal = p.taskCount ?? 0;
              const pDone = p.completedTaskCount ?? 0;
              const pPct = pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0;
              return (
                <div key={p.id} className="space-y-2">
                  <div className="flex items-center justify-between text-[15px]">
                    <span className="font-medium text-[var(--text)]">{p.name}</span>
                    <span className="tabular-nums text-[var(--text-muted)]">
                      {pDone}/{pTotal} tasks ({pPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--brand)] transition-all"
                      style={{ width: `${pPct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
