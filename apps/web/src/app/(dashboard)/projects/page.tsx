'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PROJECT_STATUS_LABELS,
  ProjectStatus,
  type ProjectSummary,
  type SortOrder,
} from '@taskflow/shared';
import {
  Calendar,
  FolderKanban,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { ProjectFormModal } from '@/components/projects/project-form-modal';
import { ProjectStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, Pagination, Skeleton } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';
import { ApiClientError } from '@/lib/api/client';
import { projectsApi } from '@/lib/api/projects.api';
import { cn, formatDate } from '@/lib/utils/cn';
import type { ProjectFormValues } from '@/lib/validation/schemas';

const VALID_PROJECT_STATUSES = new Set<string>(Object.values(ProjectStatus));

function ProjectsPageContent() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const [status, setStatus] = useState<ProjectStatus | ''>(() => {
    const raw = searchParams.get('status') ?? '';
    return VALID_PROJECT_STATUSES.has(raw) ? (raw as ProjectStatus) : '';
  });
  const [sortBy, setSortBy] = useState<'createdAt' | 'name' | 'status' | 'endDate'>('createdAt');
  const [order, setOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(() => {
    const raw = Number(searchParams.get('page') ?? '1');
    return Number.isInteger(raw) && raw > 0 ? raw : 1;
  });
  const [viewMode, setViewMode] = useState<'grid' | 'table'>(() =>
    searchParams.get('view') === 'table' ? 'table' : 'grid',
  );
  const limit = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
    if (status) params.set('status', status);
    if (viewMode === 'table') params.set('view', 'table');
    if (page > 1) params.set('page', String(page));
    const nextQs = params.toString();
    const currentQs = searchParams.toString();
    if (nextQs !== currentQs) {
      router.replace(nextQs ? `${pathname}?${nextQs}` : pathname, { scroll: false });
    }
  }, [debouncedSearch, status, viewMode, page, pathname, router, searchParams]);

  const projectsQuery = useQuery({
    queryKey: ['projects', { search: debouncedSearch, status, sortBy, order, page, limit }],
    queryFn: () =>
      projectsApi.list({
        search: debouncedSearch,
        status,
        sortBy,
        order,
        page,
        limit,
      }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createMutation = useMutation({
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
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to create project');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ProjectFormValues }) =>
      projectsApi.update(id, {
        name: values.name,
        description: values.description || null,
        status: values.status,
        startDate: values.startDate || null,
        endDate: values.endDate || null,
      }),
    onSuccess: () => {
      toast.success('Project updated');
      setEditing(null);
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to update project');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => projectsApi.remove(id),
    onSuccess: () => {
      toast.success('Project deleted');
      setDeleting(null);
      invalidate();
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to delete project');
    },
  });

  const hasFilters = Boolean(search || status);
  const clearFilters = () => {
    setSearch('');
    setStatus('');
    setPage(1);
  };

  const items = projectsQuery.data?.items ?? [];
  const meta = projectsQuery.data?.meta;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-[var(--text)] sm:text-[28px]">
            Projects
          </h2>
          <p className="mt-0.5 text-[15px] text-[var(--text-muted)]">
            Organize milestones, schedules, and task progress.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          New project
        </Button>
      </div>

      {/* Unified Toolbar */}
      <div className="card-surface space-y-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick project status filter">
          {[
            { value: '' as const, label: 'All statuses' },
            { value: ProjectStatus.NOT_STARTED, label: PROJECT_STATUS_LABELS[ProjectStatus.NOT_STARTED] },
            { value: ProjectStatus.IN_PROGRESS, label: PROJECT_STATUS_LABELS[ProjectStatus.IN_PROGRESS] },
            { value: ProjectStatus.COMPLETED, label: PROJECT_STATUS_LABELS[ProjectStatus.COMPLETED] },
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
                  'inline-flex h-8 items-center rounded-full border px-3 text-[14px] font-semibold transition-colors cursor-pointer',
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
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
          <Input
            placeholder="Search projects by name..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-8"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Sort projects"
            value={`${sortBy}:${order}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split(':');
              setSortBy(field as typeof sortBy);
              setOrder(dir as SortOrder);
              setPage(1);
            }}
            className="w-40"
          >
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="name:asc">Name (A–Z)</option>
            <option value="name:desc">Name (Z–A)</option>
            <option value="endDate:asc">End date</option>
            <option value="status:asc">Status</option>
          </Select>

          {/* View Mode Toggle */}
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5">
            <button
              type="button"
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer',
                viewMode === 'table'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear all
            </Button>
          )}
        </div>
        </div>
      </div>

      {projectsQuery.isError && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[15px] text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          <span>
            {projectsQuery.error instanceof ApiClientError
              ? projectsQuery.error.message
              : 'Failed to load projects.'}
          </span>
          <Button variant="secondary" size="sm" onClick={() => void projectsQuery.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {/* Loading / Empty / Content */}
      {projectsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card-surface p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-2 h-3 w-full" />
              <Skeleton className="mt-5 h-2 w-full" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-4 w-4" />}
          title={hasFilters ? 'No matching projects' : 'No projects yet'}
          description={
            hasFilters
              ? 'Try adjusting your search or status filter.'
              : 'Create your first project to start tracking work.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button size="sm" onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                New project
              </Button>
            )
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((project) => {
              const total = project.taskCount ?? 0;
              const done = project.completedTaskCount ?? 0;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              return (
                <div
                  key={project.id}
                  className="card-surface group flex flex-col justify-between p-5 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/projects/${project.id}`}
                        className="min-w-0 flex-1"
                      >
                        <h3 className="truncate text-[14px] font-semibold text-[var(--text)] group-hover:text-[var(--brand)] transition-colors">
                          {project.name}
                        </h3>
                      </Link>
                      <ProjectStatusBadge status={project.status} />
                    </div>
                    <p className="mt-2 line-clamp-2 min-h-[34px] text-[14px] leading-relaxed text-[var(--text-muted)]">
                      {project.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-[14px] text-[var(--text-muted)]">
                        <span>Progress</span>
                        <span className="tabular-nums font-medium text-[var(--text)]">
                          {done}/{total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--brand)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                      <span className="inline-flex items-center gap-1.5 text-[14px] text-[var(--text-muted)]">
                        <Calendar className="h-3 w-3" />
                        {formatDate(project.endDate)}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${project.name}`}
                          onClick={() => {
                            setEditing(project);
                            setModalOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${project.name}`}
                          onClick={() => setDeleting(project)}
                          className="hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {meta && meta.totalPages > 1 && (
            <div className="card-surface overflow-hidden">
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                total={meta.total}
                limit={meta.limit}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-hover)] text-[14px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="hidden px-4 py-3 md:table-cell">Schedule</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((project) => {
                  const total = project.taskCount ?? 0;
                  const done = project.completedTaskCount ?? 0;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  return (
                    <tr
                      key={project.id}
                      className="transition-colors hover:bg-[var(--surface-hover)]"
                    >
                      <td className="px-5 py-3.5">
                        <Link href={`/projects/${project.id}`} className="block max-w-xs">
                          <p className="truncate font-medium text-[var(--text)] hover:text-[var(--brand)]">
                            {project.name}
                          </p>
                          {project.description && (
                            <p className="mt-0.5 truncate text-[14px] text-[var(--text-muted)]">
                              {project.description}
                            </p>
                          )}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <ProjectStatusBadge status={project.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                            <div
                              className="h-full rounded-full bg-[var(--brand)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="tabular-nums text-[14px] text-[var(--text-muted)]">
                            {done}/{total}
                          </span>
                        </div>
                      </td>
                      <td className="hidden px-4 py-3.5 text-[14px] text-[var(--text-muted)] md:table-cell whitespace-nowrap">
                        {formatDate(project.startDate)} → {formatDate(project.endDate)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${project.name}`}
                            onClick={() => {
                              setEditing(project);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${project.name}`}
                            onClick={() => setDeleting(project)}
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
        </div>
      )}

      <ProjectFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        project={editing}
        loading={createMutation.isPending || updateMutation.isPending}
        onSubmit={async (values) => {
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, values });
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
        title="Delete project?"
        description={`"${deleting?.name ?? ''}" and all tasks inside it will be permanently deleted.`}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card-surface p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-2 h-3 w-full" />
              <Skeleton className="mt-5 h-2 w-full" />
            </div>
          ))}
        </div>
      }
    >
      <ProjectsPageContent />
    </Suspense>
  );
}
