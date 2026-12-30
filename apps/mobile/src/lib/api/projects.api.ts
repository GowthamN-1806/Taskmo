import type {
  PaginatedResult,
  ProjectStatus,
  ProjectSummary,
  SortOrder,
} from '@taskflow/shared';
import { apiRequest, buildQueryString } from './client';

export interface ProjectQueryParams {
  search?: string;
  status?: ProjectStatus | '';
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'updatedAt' | 'name' | 'status' | 'startDate' | 'endDate';
  order?: SortOrder;
}

export interface CreateProjectPayload {
  name: string;
  description?: string | null;
  status?: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
}

export interface UpdateProjectPayload {
  name?: string;
  description?: string | null;
  status?: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
}

export const projectsApi = {
  list(params: ProjectQueryParams = {}): Promise<PaginatedResult<ProjectSummary>> {
    const qs = buildQueryString({
      search: params.search,
      status: params.status || undefined,
      page: params.page ?? 1,
      limit: params.limit ?? 50,
      sortBy: params.sortBy ?? 'updatedAt',
      order: params.order ?? 'desc',
    });
    return apiRequest<PaginatedResult<ProjectSummary>>(`/projects${qs}`);
  },

  getById(id: string): Promise<ProjectSummary> {
    return apiRequest<ProjectSummary>(`/projects/${id}`);
  },

  create(payload: CreateProjectPayload): Promise<ProjectSummary> {
    return apiRequest<ProjectSummary>('/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: UpdateProjectPayload): Promise<ProjectSummary> {
    return apiRequest<ProjectSummary>(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string): Promise<{ deleted: true; id: string }> {
    return apiRequest<{ deleted: true; id: string }>(`/projects/${id}`, {
      method: 'DELETE',
    });
  },
};
