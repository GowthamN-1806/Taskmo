import type { UserSummary } from '@taskflow/shared';
import { apiRequest } from './client';

export const usersApi = {
  getMe(): Promise<UserSummary> {
    return apiRequest<UserSummary>('/users/me');
  },

  updateMe(payload: { fullName: string }): Promise<UserSummary> {
    return apiRequest<UserSummary>('/users/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};
