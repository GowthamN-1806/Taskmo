'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CheckSquare } from 'lucide-react';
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-12">
      <div className="mb-7 flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-fg)]">
          <CheckSquare className="h-4 w-4" strokeWidth={2.25} />
        </div>
        <span className="text-base font-semibold tracking-tight text-[var(--text)]">
          TaskFlow
        </span>
      </div>
      <div className="w-full max-w-[380px] rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
        {children}
      </div>
      <p className="mt-6 text-xs text-[var(--text-subtle)]">
        Synced across Web and Android
      </p>
    </div>
  );
}
