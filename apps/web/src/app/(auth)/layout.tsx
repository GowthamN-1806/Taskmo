'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CheckSquare, ShieldCheck, Smartphone, RefreshCw } from 'lucide-react';
import { useAuth } from '@/providers/auth-provider';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, isLoading, router]);

  return (
    <div className="flex min-h-screen bg-[var(--bg)]">
      {/* Subtle Brand Panel on Desktop */}
      <div className="hidden w-[42%] flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)] p-10 lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--shadow-xs)]">
            <CheckSquare className="h-4 w-4" strokeWidth={2.4} />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-[var(--text)]">
            Taskmo
          </span>
        </div>

        <div className="max-w-sm space-y-6">
          <div className="space-y-2.5">
            <h2 className="text-[28px] font-semibold leading-tight tracking-tight text-[var(--text)]">
              Focused project tracking, across web and mobile.
            </h2>
            <p className="text-[14px] leading-relaxed text-[var(--text-muted)]">
              Organize projects, prioritize tasks, and stay in sync with a calm, distraction-free workspace.
            </p>
          </div>

          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5 text-[15px] text-[var(--text-secondary)]">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="h-4 w-4 text-[var(--brand)] shrink-0" />
              <span>Real-time sync between Web and Android</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[var(--brand)] shrink-0" />
              <span>HttpOnly cookies &amp; Android Keystore sessions</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-4 w-4 text-[var(--brand)] shrink-0" />
              <span>One account, one shared workspace</span>
            </div>
          </div>
        </div>

        <p className="text-[14px] text-[var(--text-subtle)]">
          Taskmo Project Management System
        </p>
      </div>

      {/* Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6">
        <div className="mb-7 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)]">
            <CheckSquare className="h-4 w-4" strokeWidth={2.4} />
          </div>
          <span className="text-[16px] font-semibold tracking-tight text-[var(--text)]">
            Taskmo
          </span>
        </div>

        <div className="card-surface w-full max-w-[400px] p-7">
          {children}
        </div>
      </div>
    </div>
  );
}
