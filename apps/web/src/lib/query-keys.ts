export const queryKeys = {
  dashboard: ['dashboard'] as const,
  profile: ['users', 'me'] as const,
  projects: {
    all: ['projects'] as const,
    list: (filters: Record<string, unknown>) => ['projects', 'list', filters] as const,
    options: ['projects', 'options'] as const,
    recent: ['projects', 'recent'] as const,
    detail: (id: string) => ['projects', 'detail', id] as const,
  },
  tasks: {
    all: ['tasks'] as const,
    list: (filters: Record<string, unknown>) => ['tasks', 'list', filters] as const,
    dashboardWork: ['tasks', 'dashboard-work'] as const,
    calendar: ['tasks', 'calendar'] as const,
    analytics: ['tasks', 'analytics'] as const,
    detail: (id: string) => ['tasks', 'detail', id] as const,
  },
};
