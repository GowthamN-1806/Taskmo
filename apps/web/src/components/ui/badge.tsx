import {
  PROJECT_STATUS_LABELS,
  ProjectStatus,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TaskPriority,
  TaskStatus,
} from '@taskflow/shared';
import { cn } from '@/lib/utils/cn';

const pillBase =
  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap';

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const styles: Record<ProjectStatus, string> = {
    [ProjectStatus.NOT_STARTED]:
      'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400',
    [ProjectStatus.IN_PROGRESS]:
      'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
    [ProjectStatus.COMPLETED]:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
  };

  const dots: Record<ProjectStatus, string> = {
    [ProjectStatus.NOT_STARTED]: 'bg-zinc-400',
    [ProjectStatus.IN_PROGRESS]: 'bg-blue-500',
    [ProjectStatus.COMPLETED]: 'bg-emerald-500',
  };

  return (
    <span className={cn(pillBase, styles[status])}>
      <span className={cn('h-1.5 w-1.5 rounded-full', dots[status])} />
      {PROJECT_STATUS_LABELS[status]}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const styles: Record<TaskStatus, string> = {
    [TaskStatus.PENDING]:
      'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400',
    [TaskStatus.IN_PROGRESS]:
      'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
    [TaskStatus.COMPLETED]:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
  };

  const dots: Record<TaskStatus, string> = {
    [TaskStatus.PENDING]: 'bg-zinc-400',
    [TaskStatus.IN_PROGRESS]: 'bg-blue-500',
    [TaskStatus.COMPLETED]: 'bg-emerald-500',
  };

  return (
    <span className={cn(pillBase, styles[status])}>
      <span className={cn('h-1.5 w-1.5 rounded-full', dots[status])} />
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, string> = {
    [TaskPriority.LOW]:
      'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400',
    [TaskPriority.MEDIUM]:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
    [TaskPriority.HIGH]:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300',
  };

  return (
    <span className={cn(pillBase, styles[priority])}>
      {TASK_PRIORITY_LABELS[priority]}
    </span>
  );
}
