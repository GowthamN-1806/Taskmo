import type {
  PaginatedResult,
  SortOrder,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '@taskflow/shared';
import { apiRequest, buildQueryString } from './client';

export interface TaskQueryParams {
  search?: string;
  projectId?: string;
  status?: TaskStatus | '';
  priority?: TaskPriority | '';
  dueDateFrom?: string;
  dueDateTo?: string;
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'updatedAt' | 'name' | 'priority' | 'status' | 'dueDate';
  order?: SortOrder;
}

export interface CreateTaskPayload {
  projectId: string;
  name: string;
  description?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
}

export interface UpdateTaskPayload {
  projectId?: string;
  name?: string;
  description?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
}

export const tasksApi = {
  list(params: TaskQueryParams = {}): Promise<PaginatedResult<TaskItem>> {
    const qs = buildQueryString({
      search: params.search,
      projectId: params.projectId || undefined,
      status: params.status || undefined,
      priority: params.priority || undefined,
      dueDateFrom: params.dueDateFrom || undefined,
      dueDateTo: params.dueDateTo || undefined,
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      sortBy: params.sortBy ?? 'createdAt',
      order: params.order ?? 'desc',
    });
    return apiRequest<PaginatedResult<TaskItem>>(`/tasks${qs}`);
  },

  getById(id: string): Promise<TaskItem> {
    return apiRequest<TaskItem>(`/tasks/${id}`);
  },

  create(payload: CreateTaskPayload): Promise<TaskItem> {
    return apiRequest<TaskItem>('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: UpdateTaskPayload): Promise<TaskItem> {
    return apiRequest<TaskItem>(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string): Promise<{ deleted: true; id: string }> {
    return apiRequest<{ deleted: true; id: string }>(`/tasks/${id}`, {
      method: 'DELETE',
    });
  },
};
