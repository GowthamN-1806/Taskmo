'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TaskPriority,
  TaskStatus,
  type ProjectSummary,
  type TaskItem,
} from '@taskflow/shared';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { toDateInputValue } from '@/lib/utils/cn';
import { taskSchema, type TaskFormValues } from '@/lib/validation/schemas';

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: TaskFormValues) => Promise<void>;
  projects: ProjectSummary[];
  defaultProjectId?: string;
  task?: TaskItem | null;
  loading?: boolean;
}

export function TaskFormModal({
  open,
  onClose,
  onSubmit,
  projects,
  defaultProjectId,
  task,
  loading = false,
}: TaskFormModalProps) {
  const isEditing = Boolean(task);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      projectId: defaultProjectId ?? '',
      name: '',
      description: '',
      priority: TaskPriority.MEDIUM,
      status: TaskStatus.PENDING,
      dueDate: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (task) {
      reset({
        projectId: task.projectId,
        name: task.name,
        description: task.description ?? '',
        priority: task.priority,
        status: task.status,
        dueDate: toDateInputValue(task.dueDate),
      });
    } else {
      reset({
        projectId: defaultProjectId ?? projects[0]?.id ?? '',
        name: '',
        description: '',
        priority: TaskPriority.MEDIUM,
        status: TaskStatus.PENDING,
        dueDate: '',
      });
    }
  }, [open, task, defaultProjectId, projects, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit task' : 'New task'}
      description={
        isEditing
          ? 'Update task details, status, priority, or due date.'
          : 'Add a task to one of your projects.'
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Project" htmlFor="task-projectId" error={errors.projectId?.message}>
          <Select id="task-projectId" {...register('projectId')}>
            <option value="">Select a project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Task name" htmlFor="task-name" error={errors.name?.message}>
          <Input
            id="task-name"
            placeholder="e.g. Finalize dashboard metrics"
            {...register('name')}
          />
        </Field>

        <Field
          label="Description"
          htmlFor="task-description"
          error={errors.description?.message}
        >
          <Textarea
            id="task-description"
            placeholder="Add context or acceptance notes..."
            {...register('description')}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Priority" htmlFor="task-priority" error={errors.priority?.message}>
            <Select id="task-priority" {...register('priority')}>
              {Object.values(TaskPriority).map((priority) => (
                <option key={priority} value={priority}>
                  {TASK_PRIORITY_LABELS[priority]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Status" htmlFor="task-status" error={errors.status?.message}>
            <Select id="task-status" {...register('status')}>
              {Object.values(TaskStatus).map((status) => (
                <option key={status} value={status}>
                  {TASK_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Due date" htmlFor="task-dueDate" error={errors.dueDate?.message}>
          <Input id="task-dueDate" type="date" {...register('dueDate')} />
        </Field>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" loading={loading} disabled={projects.length === 0}>
            {isEditing ? 'Save changes' : 'Create task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
