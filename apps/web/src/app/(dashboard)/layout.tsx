'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Calendar,
  CheckSquare,
  FolderKanban,
  GanttChartSquare,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { CommandPalette } from '@/components/layout/command-palette';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn, getInitials } from '@/lib/utils/cn';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';

const PRIMARY_NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tasks', label: 'My Tasks', icon: ListTodo },
  { href: '/projects', label: 'Projects', icon: FolderKanban },
  { href: '/calendar', label: 'Calendar', icon: Calendar },
  { href: '/timeline', label: 'Timeline', icon: GanttChartSquare },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
];

function getPageTitle(pathname: string): string {
  if (pathname.startsWith('/projects/')) return 'Project Details';
  if (pathname.startsWith('/projects')) return 'Projects';
  if (pathname.startsWith('/tasks')) return 'My Tasks';
  if (pathname.startsWith('/calendar')) return 'Calendar';
  if (pathname.startsWith('/timeline')) return 'Timeline';
  if (pathname.startsWith('/analytics')) return 'Analytics';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'Dashboard';
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--brand)]" />
      </div>
    );
  }

  const navLinkClass = (active: boolean, isNarrow: boolean) =>
    cn(
      'flex h-[46px] items-center gap-3.5 rounded-xl px-3.5 text-[16px] font-medium transition-colors duration-150',
      active
        ? 'bg-[var(--brand-soft)] text-[var(--brand)] border border-[var(--brand-border)]'
        : 'text-[var(--text-secondary)] border border-transparent hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
      isNarrow && 'justify-center px-0',
    );

  const sidebarContent = (isMobile = false) => {
    const isNarrow = collapsed && !isMobile;
    const settingsActive = pathname.startsWith('/settings');

    return (
      <div className="flex h-full flex-col">
        {/* Brand */}
        <div
          className={cn(
            'flex h-[72px] items-center border-b border-[var(--border-subtle)] px-4',
            isNarrow ? 'justify-center' : 'justify-between',
          )}
        >
          <Link href="/dashboard" className="flex items-center gap-3 overflow-hidden">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)]">
              <CheckSquare className="h-5 w-5" strokeWidth={2.4} />
            </div>
            {!isNarrow && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[18px] font-bold tracking-tight text-[var(--text)]">
                  Taskmo
                </p>
                <p className="truncate text-[14px] text-[var(--text-muted)]">
                  Workspace
                </p>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          ) : !isNarrow ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="hidden rounded-lg p-1.5 text-[var(--text-subtle)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] lg:inline-flex cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1.5 px-3 py-5" aria-label="Primary navigation">
          {PRIMARY_NAV.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== '/dashboard' && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                title={isNarrow ? label : undefined}
                className={navLinkClass(active, isNarrow)}
              >
                <Icon
                  className={cn(
                    'h-5 w-5 shrink-0',
                    active ? 'text-[var(--brand)]' : 'text-[var(--text-muted)]',
                  )}
                  strokeWidth={active ? 2.1 : 1.75}
                />
                {!isNarrow && <span className="truncate">{label}</span>}
              </Link>
            );
          })}

          {isNarrow && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="mt-4 flex h-[46px] w-full items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
            >
              <PanelLeftOpen className="h-5 w-5" />
            </button>
          )}
        </nav>

        {/* Bottom: Settings + User Profile */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] p-3">
          <Link
            href="/settings"
            title={isNarrow ? 'Settings' : undefined}
            className={navLinkClass(settingsActive, isNarrow)}
          >
            <Settings
              className={cn(
                'h-5 w-5 shrink-0',
                settingsActive ? 'text-[var(--brand)]' : 'text-[var(--text-muted)]',
              )}
              strokeWidth={settingsActive ? 2.1 : 1.75}
            />
            {!isNarrow && <span className="truncate">Settings</span>}
          </Link>

          {isNarrow ? (
            <div className="flex flex-col items-center gap-2 pt-1">
              <Link
                href="/settings"
                title={user.fullName}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[15px] font-semibold text-[var(--brand)] ring-1 ring-[var(--brand-border)]"
              >
                {getInitials(user.fullName)}
              </Link>
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(true)}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-hover)] p-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[15px] font-semibold text-[var(--brand)] ring-1 ring-[var(--brand-border)]">
                {getInitials(user.fullName)}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-[14px] font-semibold text-[var(--text)]">
                  {user.fullName}
                </p>
                <p className="truncate text-[14px] text-[var(--text-muted)]">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(true)}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-[var(--border)] bg-[var(--sidebar)] transition-[width] duration-150 lg:block',
          collapsed ? 'w-[78px]' : 'w-[268px]',
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-[280px] border-r border-[var(--border)] bg-[var(--sidebar)] shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--bg)]/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-[15px]">
              {pathname.startsWith('/projects/') && (
                <>
                  <Link
                    href="/projects"
                    className="font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    Projects
                  </Link>
                  <span className="text-[var(--text-subtle)]">/</span>
                </>
              )}
              <span className="truncate font-semibold text-[var(--text)]">
                {getPageTitle(pathname)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[14px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] sm:w-64 md:w-72 cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden flex-1 truncate text-left sm:inline">
                Search tasks &amp; projects...
              </span>
              <kbd className="hidden rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[12px] font-medium text-[var(--text-subtle)] sm:inline-block">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px]" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />

      <ConfirmDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          void logout();
        }}
        title="Sign out of Taskmo?"
        description="Your current browser session will be revoked and you will need to sign in again."
        confirmLabel="Sign out"
      />
    </div>
  );
}
