'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { TaskItem } from '@taskflow/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, toDateInputValue } from '@/lib/utils/cn';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function MiniCalendar({ tasks }: { tasks: TaskItem[] }) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const todayKey = new Date().toISOString().slice(0, 10);

  const taskCountByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const key = toDateInputValue(t.dueDate);
      if (key) map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [tasks]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = cursor.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <section className="card-surface p-6">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href="/calendar"
          className="text-[19px] font-semibold tracking-tight text-[var(--text)] hover:text-[var(--brand)] transition-colors"
        >
          {monthLabel}
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="py-1 text-[14px] font-semibold text-[var(--text-subtle)]"
          >
            {d}
          </div>
        ))}
        {cells.map((day, idx) => {
          if (!day) return <div key={`empty-${idx}`} />;
          const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isToday = key === todayKey;
          const count = taskCountByDay.get(key) ?? 0;
          return (
            <Link
              key={key}
              href="/calendar"
              className={cn(
                'relative flex h-10 flex-col items-center justify-center rounded-lg text-[14px] font-medium transition-colors',
                isToday
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]',
              )}
            >
              <span className="tabular-nums">{day}</span>
              {count > 0 && (
                <span
                  className={cn(
                    'absolute bottom-1 h-1.5 w-1.5 rounded-full',
                    isToday ? 'bg-[var(--accent-fg)]' : 'bg-[var(--brand)]',
                  )}
                />
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
