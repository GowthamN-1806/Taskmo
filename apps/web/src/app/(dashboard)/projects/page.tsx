'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PROJECT_STATUS_LABELS,
  ProjectStatus,
  type ProjectSummary,
  type SortOrder,
} from '@taskflow/shared';
import {
  FolderKanban,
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
import { formatDate } from '@/lib/utils/cn';
import type { ProjectFormValues } from '@/lib/validation/schemas';

export default function ProjectsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'name' | 'status' | 'endDate'>('createdAt');
  const [order, setOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null);

  const debouncedSearch = useDebounce(search, 300);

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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
            Projects
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Manage project timelines, status, and task completion.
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

      {/* Filters Toolbar */}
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
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ProjectStatus | '');
              setPage(1);
            }}
            className="w-40"
          >
            <option value="">All statuses</option>
            {Object.values(ProjectStatus).map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Sort projects"
            value={`${sortBy}:${order}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split(':');
              setSortBy(field as typeof sortBy);
              setOrder(dir as SortOrder);
              setPage(1);
            }}
            className="w-44"
          >
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="name:asc">Name (A–Z)</option>
            <option value="name:desc">Name (Z–A)</option>
            <option value="endDate:asc">End date (soonest)</option>
            <option value="status:asc">Status</option>
          </Select>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {projectsQuery.isError && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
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

      {/* Projects Table */}
      <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        {projectsQuery.isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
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
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/50 text-xs font-medium text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Project</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Tasks</th>
                    <th className="hidden px-4 py-2.5 md:table-cell">Schedule</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {items.map((project) => (
                    <tr
                      key={project.id}
                      className="transition-colors hover:bg-[var(--surface-subtle)]/40"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/projects/${project.id}`}
                          className="block max-w-xs"
                        >
                          <p className="truncate font-medium text-[var(--text)] hover:underline underline-offset-4">
                            {project.name}
                          </p>
                          {project.description && (
                            <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                              {project.description}
                            </p>
                          )}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <ProjectStatusBadge status={project.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                        {project.completedTaskCount ?? 0} / {project.taskCount ?? 0}
                      </td>
                      <td className="hidden px-4 py-3 text-xs text-[var(--text-muted)] md:table-cell whitespace-nowrap">
                        {formatDate(project.startDate)} → {formatDate(project.endDate)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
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
                  ))}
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
