'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TaskPriority,
  TaskStatus,
  type TaskItem,
} from '@taskflow/shared';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FolderKanban,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { cn, formatDate, isOverdue } from '@/lib/utils/cn';

interface TaskDetailPanelProps {
  task: TaskItem | null;
  onClose: () => void;
  onEdit: (task: TaskItem) => void;
  onDelete: (task: TaskItem) => void;
  onUpdateField: (
    taskId: string,
    payload: { status?: TaskStatus; priority?: TaskPriority },
  ) => void;
  isUpdating?: boolean;
}

export function TaskDetailPanel({
  task,
  onClose,
  onEdit,
  onDelete,
  onUpdateField,
  isUpdating = false,
}: TaskDetailPanelProps) {
  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const completed = task.status === TaskStatus.COMPLETED;
  const overdue = isOverdue(task.dueDate, task.status);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Task details"
    >
      <div
        className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow-md)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-2">
            <TaskStatusBadge status={task.status} />
            <TaskPriorityBadge priority={task.priority} />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div className="flex items-start gap-3">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() =>
                onUpdateField(task.id, {
                  status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
                })
              }
              aria-label={completed ? 'Mark as pending' : 'Mark as completed'}
              aria-pressed={completed}
              className="mt-1 shrink-0 text-[var(--text-subtle)] hover:text-[var(--brand)] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {completed ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              ) : (
                <Circle className="h-5 w-5" />
              )}
            </button>
            <h2
              className={cn(
                'text-[20px] font-semibold leading-snug tracking-tight text-[var(--text)]',
                completed && 'line-through text-[var(--text-muted)]',
              )}
            >
              {task.name}
            </h2>
          </div>

          {/* Quick Controls */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-hover)] p-4">
            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--text-muted)]">
                Status
              </label>
              <Select
                disabled={isUpdating}
                value={task.status}
                onChange={(e) =>
                  onUpdateField(task.id, { status: e.target.value as TaskStatus })
                }
                className="h-9 text-[15px]"
              >
                {Object.values(TaskStatus).map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--text-muted)]">
                Priority
              </label>
              <Select
                disabled={isUpdating}
                value={task.priority}
                onChange={(e) =>
                  onUpdateField(task.id, { priority: e.target.value as TaskPriority })
                }
                className="h-9 text-[15px]"
              >
                {Object.values(TaskPriority).map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Metadata */}
          <div className="space-y-3 border-y border-[var(--border-subtle)] py-4 text-[15px]">
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                <FolderKanban className="h-4 w-4" />
                Project
              </span>
              {task.project ? (
                <Link
                  href={`/projects/${task.project.id}`}
                  onClick={onClose}
                  className="font-medium text-[var(--brand)] hover:underline underline-offset-4"
                >
                  {task.project.name}
                </Link>
              ) : (
                <span className="text-[var(--text-muted)]">—</span>
              )}
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                <Calendar className="h-4 w-4" />
                Due date
              </span>
              <span
                className={cn(
                  'tabular-nums font-medium',
                  overdue ? 'text-red-600 dark:text-red-400' : 'text-[var(--text)]',
                )}
              >
                {formatDate(task.dueDate)}
                {overdue ? ' · Overdue' : ''}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                <Clock className="h-4 w-4" />
                Created
              </span>
              <span className="tabular-nums text-[var(--text-secondary)]">
                {formatDate(task.createdAt)}
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <h3 className="text-[15px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              Description
            </h3>
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {task.description || 'No description added for this task.'}
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-6 py-4">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onDelete(task)}
            className="hover:text-red-600 dark:hover:text-red-400"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
          <Button size="sm" onClick={() => onEdit(task)}>
            <Pencil className="h-4 w-4" />
            Edit task
          </Button>
        </div>
      </aside>
    </div>
  );
}
