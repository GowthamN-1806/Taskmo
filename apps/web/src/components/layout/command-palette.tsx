'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  FolderKanban,
  GanttChartSquare,
  LayoutDashboard,
  ListTodo,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { ProjectStatusBadge, TaskPriorityBadge } from '@/components/ui/badge';
import { useDebounce } from '@/hooks/use-debounce';
import { projectsApi } from '@/lib/api/projects.api';
import { tasksApi } from '@/lib/api/tasks.api';
import { cn } from '@/lib/utils/cn';

interface CommandItem {
  id: string;
  group: 'Actions' | 'Navigation' | 'Projects' | 'Tasks';
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const debouncedQuery = useDebounce(query.trim(), 200);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const id = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(id);
  }, [open]);

  const projectsQuery = useQuery({
    queryKey: ['command', 'projects', debouncedQuery],
    queryFn: () => projectsApi.list({ search: debouncedQuery || undefined, limit: 5 }),
    enabled: open,
    staleTime: 10_000,
  });

  const tasksQuery = useQuery({
    queryKey: ['command', 'tasks', debouncedQuery],
    queryFn: () => tasksApi.list({ search: debouncedQuery || undefined, limit: 5 }),
    enabled: open,
    staleTime: 10_000,
  });

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();

    const staticActions: CommandItem[] = [
      {
        id: 'act-new-project',
        group: 'Actions' as const,
        label: 'Create new project',
        subtitle: 'Open the projects workspace to add a project',
        icon: <Plus className="h-4 w-4 text-[var(--brand)]" />,
        onSelect: () => {
          router.push('/projects');
          onClose();
        },
      },
      {
        id: 'act-new-task',
        group: 'Actions' as const,
        label: 'Create new task',
        subtitle: 'Open tasks to create and prioritize work',
        icon: <Plus className="h-4 w-4 text-[var(--brand)]" />,
        onSelect: () => {
          router.push('/tasks');
          onClose();
        },
      },
    ].filter((i) => !q || i.label.toLowerCase().includes(q));

    const navItems: CommandItem[] = [
      {
        id: 'nav-dashboard',
        group: 'Navigation' as const,
        label: 'Overview',
        subtitle: 'Dashboard command centre',
        icon: <LayoutDashboard className="h-4 w-4" />,
        onSelect: () => {
          router.push('/dashboard');
          onClose();
        },
      },
      {
        id: 'nav-projects',
        group: 'Navigation' as const,
        label: 'Projects',
        subtitle: 'Browse grid and list views',
        icon: <FolderKanban className="h-4 w-4" />,
        onSelect: () => {
          router.push('/projects');
          onClose();
        },
      },
      {
        id: 'nav-tasks',
        group: 'Navigation' as const,
        label: 'All Tasks',
        subtitle: 'List and Kanban board',
        icon: <ListTodo className="h-4 w-4" />,
        onSelect: () => {
          router.push('/tasks');
          onClose();
        },
      },
      {
        id: 'nav-calendar',
        group: 'Navigation' as const,
        label: 'Calendar',
        subtitle: 'Monthly task deadlines',
        icon: <Calendar className="h-4 w-4" />,
        onSelect: () => {
          router.push('/calendar');
          onClose();
        },
      },
      {
        id: 'nav-timeline',
        group: 'Navigation' as const,
        label: 'Timeline',
        subtitle: 'Project schedule & progress',
        icon: <GanttChartSquare className="h-4 w-4" />,
        onSelect: () => {
          router.push('/timeline');
          onClose();
        },
      },
      {
        id: 'nav-analytics',
        group: 'Navigation' as const,
        label: 'Analytics',
        subtitle: 'Completion rates & priority breakdown',
        icon: <BarChart3 className="h-4 w-4" />,
        onSelect: () => {
          router.push('/analytics');
          onClose();
        },
      },
      {
        id: 'nav-settings',
        group: 'Navigation' as const,
        label: 'Settings',
        subtitle: 'Profile, appearance, session',
        icon: <Settings className="h-4 w-4" />,
        onSelect: () => {
          router.push('/settings');
          onClose();
        },
      },
    ].filter((i) => !q || i.label.toLowerCase().includes(q) || (i.subtitle?.toLowerCase().includes(q) ?? false));

    const projectItems: CommandItem[] = (projectsQuery.data?.items ?? []).map((p) => ({
      id: `proj-${p.id}`,
      group: 'Projects',
      label: p.name,
      subtitle: `${p.completedTaskCount ?? 0}/${p.taskCount ?? 0} tasks completed`,
      icon: <FolderKanban className="h-4 w-4 text-[var(--brand)]" />,
      badge: <ProjectStatusBadge status={p.status} />,
      onSelect: () => {
        router.push(`/projects/${p.id}`);
        onClose();
      },
    }));

    const taskItems: CommandItem[] = (tasksQuery.data?.items ?? []).map((t) => ({
      id: `task-${t.id}`,
      group: 'Tasks',
      label: t.name,
      subtitle: t.project?.name ?? 'Project',
      icon: <ListTodo className="h-4 w-4" />,
      badge: <TaskPriorityBadge priority={t.priority} />,
      onSelect: () => {
        router.push(`/projects/${t.projectId}`);
        onClose();
      },
    }));

    return [...staticActions, ...navItems, ...projectItems, ...taskItems];
  }, [query, projectsQuery.data, tasksQuery.data, router, onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          items.length > 0 ? (prev - 1 + items.length) % items.length : 0,
        );
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  const groups: CommandItem['group'][] = ['Actions', 'Navigation', 'Projects', 'Tasks'];
  const isSearching = projectsQuery.isFetching || tasksQuery.isFetching;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Global command palette"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow-md)]">
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, tasks, or jump to a command..."
            className="h-14 flex-1 bg-transparent text-[15px] text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="hidden rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-muted)] sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[420px] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-[14px] font-medium text-[var(--text)]">
                {isSearching ? 'Searching workspace...' : 'No matching results'}
              </p>
              <p className="mt-1 text-[15px] text-[var(--text-muted)]">
                Try another keyword or clear your search.
              </p>
            </div>
          ) : (
            groups.map((group) => {
              const groupItems = items.filter((item) => item.group === group);
              if (groupItems.length === 0) return null;
              return (
                <div key={group} className="mb-2 last:mb-0">
                  <p className="px-3 py-1.5 text-[14px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                    {group}
                  </p>
                  {groupItems.map((item) => {
                    const globalIdx = items.indexOf(item);
                    const isActive = globalIdx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(globalIdx)}
                        onClick={item.onSelect}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer',
                          isActive
                            ? 'bg-[var(--brand-soft)] text-[var(--text)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="shrink-0 text-[var(--text-muted)]">
                            {item.icon}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-medium text-[var(--text)]">
                              {item.label}
                            </p>
                            {item.subtitle && (
                              <p className="truncate text-[14px] text-[var(--text-muted)]">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {item.badge}
                          {isActive && (
                            <ArrowRight className="h-3.5 w-3.5 text-[var(--brand)]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)]/50 px-4 py-2 text-[15px] text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>Esc Close</span>
          </div>
          {isSearching && <span>Syncing...</span>}
        </div>
      </div>
    </div>
  );
}
