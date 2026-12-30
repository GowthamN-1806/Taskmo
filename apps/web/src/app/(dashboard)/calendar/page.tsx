'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { TaskStatus, type TaskItem } from '@taskflow/shared';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { TaskDetailPanel } from '@/components/tasks/task-detail-panel';
import { TaskFormModal } from '@/components/tasks/task-form-modal';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ApiClientError } from '@/lib/api/client';
import { projectsApi } from '@/lib/api/projects.api';
import { tasksApi } from '@/lib/api/tasks.api';
import { cn, formatDate, toDateInputValue } from '@/lib/utils/cn';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage() {
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [detailTask, setDetailTask] = useState<TaskItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [deleting, setDeleting] = useState<TaskItem | null>(null);

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'calendar'],
    queryFn: () => tasksApi.list({ page: 1, limit: 100, sortBy: 'dueDate', order: 'asc' }),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'options'],
    queryFn: () => projectsApi.list({ page: 1, limit: 100, sortBy: 'name', order: 'asc' }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: Parameters<typeof tasksApi.create>[0]) => tasksApi.create(payload),
    onSuccess: () => {
      toast.success('Task created');
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : 'Failed to create task'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof tasksApi.update>[1] }) =>
      tasksApi.update(id, payload),
    onSuccess: () => {
      setModalOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : 'Failed to update task'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: (_r, id) => {
      toast.success('Task deleted');
      setDeleting(null);
      if (detailTask?.id === id) setDetailTask(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : 'Failed to delete task'),
  });

  const tasks = tasksQuery.data?.items ?? [];
  const tasksByDay = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const key = toDateInputValue(t.dueDate);
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
    return map;
  }, [tasks]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = new Date().toISOString().slice(0, 10);
  const monthLabel = cursor.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const selectedTasks = tasksByDay.get(selectedDay) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-tight tracking-tight text-[var(--text)]">
            Calendar
          </h1>
          <p className="mt-1 text-[16px] text-[var(--text-muted)]">
            View and manage tasks organized by due date.
          </p>
        </div>
        <Button
          disabled={(projectsQuery.data?.items.length ?? 0) === 0}
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New task
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Monthly Grid */}
        <section className="card-surface p-6 xl:col-span-8">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-[22px] font-semibold text-[var(--text)]">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const now = new Date();
                  setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDay(todayKey);
                }}
              >
                Today
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Previous month"
                onClick={() => setCursor(new Date(year, month - 1, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Next month"
                onClick={() => setCursor(new Date(year, month + 1, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {WEEKDAYS.map((d) => (
              <div
                key={d}
                className="pb-2 text-center text-[15px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]"
              >
                {d}
              </div>
            ))}
            {cells.map((day, idx) => {
              if (!day) return <div key={`e-${idx}`} className="min-h-[82px]" />;
              const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dayTasks = tasksByDay.get(key) ?? [];
              const isToday = key === todayKey;
              const isSelected = key === selectedDay;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDay(key)}
                  className={cn(
                    'flex min-h-[82px] flex-col rounded-xl border p-2 text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'border-[var(--brand)] bg-[var(--brand-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg)]/40 hover:border-[var(--border-strong)]',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-7 w-7 items-center justify-center rounded-lg text-[14px] font-semibold tabular-nums',
                      isToday
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'text-[var(--text)]',
                    )}
                  >
                    {day}
                  </span>
                  <div className="mt-1.5 space-y-1">
                    {dayTasks.slice(0, 2).map((t) => (
                      <div
                        key={t.id}
                        className={cn(
                          'truncate rounded px-1.5 py-0.5 text-[13px] font-medium',
                          t.status === TaskStatus.COMPLETED
                            ? 'bg-[var(--brand-soft)] text-[var(--brand)] line-through'
                            : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]',
                        )}
                      >
                        {t.name}
                      </div>
                    ))}
                    {dayTasks.length > 2 && (
                      <p className="px-1 text-[13px] font-medium text-[var(--text-muted)]">
                        +{dayTasks.length - 2} more
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Agenda */}
        <section className="card-surface p-6 xl:col-span-4">
          <h2 className="text-[20px] font-semibold text-[var(--text)]">
            {formatDate(selectedDay)}
          </h2>
          <p className="mt-1 text-[14px] text-[var(--text-muted)]">
            {selectedTasks.length} {selectedTasks.length === 1 ? 'task' : 'tasks'} due
          </p>

          <div className="mt-5 space-y-3">
            {selectedTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-[14px] text-[var(--text-muted)]">
                No tasks scheduled for this date.
              </div>
            ) : (
              selectedTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTask(t)}
                  className="block w-full rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] p-4 text-left transition-colors hover:border-[var(--brand-border)] cursor-pointer"
                >
                  <p className="text-[15px] font-semibold text-[var(--text)]">
                    {t.name}
                  </p>
                  <p className="mt-0.5 text-[15px] text-[var(--text-muted)]">
                    {t.project?.name ?? 'Project'}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <TaskPriorityBadge priority={t.priority} />
                    <TaskStatusBadge status={t.status} />
                  </div>
                </button>
              ))
            )}
          </div>
        </section>
      </div>

      <TaskDetailPanel
        task={detailTask ? (tasks.find((t) => t.id === detailTask.id) ?? detailTask) : null}
        onClose={() => setDetailTask(null)}
        onEdit={(task) => {
          setDetailTask(null);
          setEditing(task);
          setModalOpen(true);
        }}
        onDelete={(task) => setDeleting(task)}
        onUpdateField={(id, payload) => updateMutation.mutate({ id, payload })}
      />

      <TaskFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        task={editing}
        projects={projectsQuery.data?.items ?? []}
        loading={createMutation.isPending || updateMutation.isPending}
        onSubmit={async (values) => {
          const payload = {
            projectId: values.projectId,
            name: values.name,
            description: values.description || null,
            priority: values.priority,
            status: values.status,
            dueDate: values.dueDate || selectedDay || null,
          };
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, payload });
            toast.success('Task updated');
          } else {
            await createMutation.mutateAsync(payload);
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
