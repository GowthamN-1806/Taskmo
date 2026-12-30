'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  PROJECT_STATUS_LABELS,
  ProjectStatus,
  type ProjectSummary,
} from '@taskflow/shared';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { toDateInputValue } from '@/lib/utils/cn';
import { projectSchema, type ProjectFormValues } from '@/lib/validation/schemas';

interface ProjectFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
  project?: ProjectSummary | null;
  loading?: boolean;
}

export function ProjectFormModal({
  open,
  onClose,
  onSubmit,
  project,
  loading = false,
}: ProjectFormModalProps) {
  const isEditing = Boolean(project);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: '',
      description: '',
      status: ProjectStatus.NOT_STARTED,
      startDate: '',
      endDate: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (project) {
      reset({
        name: project.name,
        description: project.description ?? '',
        status: project.status,
        startDate: toDateInputValue(project.startDate),
        endDate: toDateInputValue(project.endDate),
      });
    } else {
      reset({
        name: '',
        description: '',
        status: ProjectStatus.NOT_STARTED,
        startDate: '',
        endDate: '',
      });
    }
  }, [open, project, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit project' : 'New project'}
      description={
        isEditing
          ? 'Update project details and schedule.'
          : 'Create a project to organize related tasks.'
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Project name" htmlFor="project-name" error={errors.name?.message}>
          <Input
            id="project-name"
            placeholder="e.g. Website Redesign"
            {...register('name')}
          />
        </Field>

        <Field
          label="Description"
          htmlFor="project-description"
          error={errors.description?.message}
        >
          <Textarea
            id="project-description"
            placeholder="Briefly describe the goal of this project..."
            {...register('description')}
          />
        </Field>

        <Field label="Status" htmlFor="project-status" error={errors.status?.message}>
          <Select id="project-status" {...register('status')}>
            {Object.values(ProjectStatus).map((status) => (
              <option key={status} value={status}>
                {PROJECT_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Start date"
            htmlFor="project-startDate"
            error={errors.startDate?.message}
          >
            <Input id="project-startDate" type="date" {...register('startDate')} />
          </Field>

          <Field
            label="End date"
            htmlFor="project-endDate"
            error={errors.endDate?.message}
          >
            <Input id="project-endDate" type="date" {...register('endDate')} />
          </Field>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            {isEditing ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
