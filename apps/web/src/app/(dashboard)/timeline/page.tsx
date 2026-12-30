'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Calendar, FolderKanban } from 'lucide-react';
import { ProjectStatusBadge } from '@/components/ui/badge';
import { EmptyState, Skeleton } from '@/components/ui/feedback';
import { projectsApi } from '@/lib/api/projects.api';
import { formatDate } from '@/lib/utils/cn';

export default function TimelinePage() {
  const projectsQuery = useQuery({
    queryKey: ['projects', 'timeline'],
    queryFn: () =>
      projectsApi.list({ page: 1, limit: 100, sortBy: 'startDate', order: 'asc' }),
  });

  const projects = projectsQuery.data?.items ?? [];

  const dates = projects.flatMap((p) => {
    const out: number[] = [];
    if (p.startDate) out.push(new Date(p.startDate).getTime());
    if (p.endDate) out.push(new Date(p.endDate).getTime());
    return out;
  });

  const minMs = dates.length > 0 ? Math.min(...dates) : Date.now();
  const maxMs =
    dates.length > 0 ? Math.max(...dates) : Date.now() + 30 * 24 * 60 * 60 * 1000;
  const spanMs = Math.max(maxMs - minMs, 7 * 24 * 60 * 60 * 1000);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] font-bold leading-tight tracking-tight text-[var(--text)]">
          Timeline
        </h1>
        <p className="mt-1 text-[16px] text-[var(--text-muted)]">
          Visualize project schedules, progress, and upcoming deadlines.
        </p>
      </div>

      {projectsQuery.isLoading ? (
        <div className="card-surface space-y-4 p-6">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No projects to display"
          description="Create projects with start and end dates to view them on your timeline."
        />
      ) : (
        <div className="card-surface divide-y divide-[var(--border-subtle)] overflow-hidden">
          <div className="flex items-center justify-between bg-[var(--surface-hover)] px-6 py-3.5 text-[15px] font-semibold text-[var(--text-muted)]">
            <span>Project</span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              {formatDate(new Date(minMs).toISOString())} →{' '}
              {formatDate(new Date(maxMs).toISOString())}
            </span>
          </div>

          {projects.map((p) => {
            const start = p.startDate ? new Date(p.startDate).getTime() : minMs;
            const end = p.endDate ? new Date(p.endDate).getTime() : start + spanMs * 0.15;
            const leftPct = Math.max(0, Math.min(90, ((start - minMs) / spanMs) * 100));
            const widthPct = Math.max(8, Math.min(100 - leftPct, ((end - start) / spanMs) * 100));
            const total = p.taskCount ?? 0;
            const done = p.completedTaskCount ?? 0;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;

            return (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className="block px-6 py-5 transition-colors hover:bg-[var(--surface-hover)]"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-[17px] font-semibold text-[var(--text)]">
                      {p.name}
                    </p>
                    <ProjectStatusBadge status={p.status} />
                  </div>
                  <p className="tabular-nums text-[14px] text-[var(--text-muted)]">
                    {formatDate(p.startDate)} → {formatDate(p.endDate)} · {done}/{total} tasks ({pct}%)
                  </p>
                </div>

                {/* Horizontal Timeline Track */}
                <div className="relative mt-4 h-7 w-full rounded-lg bg-[var(--surface-subtle)]">
                  <div
                    className="absolute top-0 bottom-0 overflow-hidden rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)]"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  >
                    <div
                      className="h-full bg-[var(--brand)]/85 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
