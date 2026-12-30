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
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[14px] font-medium whitespace-nowrap leading-5';

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const styles: Record<ProjectStatus, string> = {
    [ProjectStatus.NOT_STARTED]:
      'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]',
    [ProjectStatus.IN_PROGRESS]:
      'border-[#CDD9B7] bg-[#F0F4E8] text-[#445721] dark:border-[#38432E] dark:bg-[#1E2419] dark:text-[#D2E4AE]',
    [ProjectStatus.COMPLETED]:
      'border-[#B9DDA0] bg-[#ECF7E4] text-[#2F6110] dark:border-[#3C5220] dark:bg-[#1D2713] dark:text-[#C4FF52]',
  };

  const dots: Record<ProjectStatus, string> = {
    [ProjectStatus.NOT_STARTED]: 'bg-[var(--text-subtle)]',
    [ProjectStatus.IN_PROGRESS]: 'bg-[var(--olive)]',
    [ProjectStatus.COMPLETED]: 'bg-[#3F7D18] dark:bg-[#C4FF52]',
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
      'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]',
    [TaskStatus.IN_PROGRESS]:
      'border-[#CDD9B7] bg-[#F0F4E8] text-[#445721] dark:border-[#38432E] dark:bg-[#1E2419] dark:text-[#D2E4AE]',
    [TaskStatus.COMPLETED]:
      'border-[#B9DDA0] bg-[#ECF7E4] text-[#2F6110] dark:border-[#3C5220] dark:bg-[#1D2713] dark:text-[#C4FF52]',
  };

  const dots: Record<TaskStatus, string> = {
    [TaskStatus.PENDING]: 'bg-[var(--text-subtle)]',
    [TaskStatus.IN_PROGRESS]: 'bg-[var(--olive)]',
    [TaskStatus.COMPLETED]: 'bg-[#3F7D18] dark:bg-[#C4FF52]',
  };

  return (
    <span className={cn(pillBase, styles[status])}>
      <span className={cn('h-1.5 w-1.5 rounded-full', dots[status])} />
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}

/**
 * Semantic priority indicator matching spec:
 * Low = Green, Medium = Amber, High = Red.
 */
export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, string> = {
    [TaskPriority.LOW]:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    [TaskPriority.MEDIUM]:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300',
    [TaskPriority.HIGH]:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-700/60 dark:bg-red-950/50 dark:text-red-300',
  };

  const barColors: Record<TaskPriority, string> = {
    [TaskPriority.LOW]: 'bg-emerald-500 dark:bg-emerald-400',
    [TaskPriority.MEDIUM]: 'bg-amber-500 dark:bg-amber-400',
    [TaskPriority.HIGH]: 'bg-red-500 dark:bg-red-400',
  };

  const bars =
    priority === TaskPriority.HIGH ? 3 : priority === TaskPriority.MEDIUM ? 2 : 1;

  return (
    <span className={cn(pillBase, styles[priority])}>
      <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden="true">
        <span className={cn('h-1.5 w-[2.5px] rounded-[1px]', bars >= 1 ? barColors[priority] : 'bg-current/25')} />
        <span className={cn('h-2 w-[2.5px] rounded-[1px]', bars >= 2 ? barColors[priority] : 'bg-current/25')} />
        <span className={cn('h-3 w-[2.5px] rounded-[1px]', bars >= 3 ? barColors[priority] : 'bg-current/25')} />
      </span>
      {TASK_PRIORITY_LABELS[priority]}
    </span>
  );
}
