import type { DashboardSummary } from '@taskflow/shared';
import { apiRequest } from './client';

export const dashboardApi = {
  getSummary(): Promise<DashboardSummary> {
    return apiRequest<DashboardSummary>('/dashboard');
  },
};
