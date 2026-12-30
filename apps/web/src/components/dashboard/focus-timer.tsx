'use client';

import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';

const PRESETS = [
  { label: '15m', seconds: 15 * 60 },
  { label: '25m', seconds: 25 * 60 },
  { label: '45m', seconds: 45 * 60 },
];

export function FocusTimer() {
  const [duration, setDuration] = useState(PRESETS[1].seconds);
  const [remaining, setRemaining] = useState(PRESETS[1].seconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
  const secs = String(remaining % 60).padStart(2, '0');
  const progress = duration > 0 ? ((duration - remaining) / duration) * 100 : 0;

  const selectPreset = (seconds: number) => {
    setRunning(false);
    setDuration(seconds);
    setRemaining(seconds);
  };

  return (
    <section className="card-surface flex flex-col justify-between p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Timer className="h-5 w-5 text-[var(--brand)]" />
          <h2 className="text-[19px] font-semibold tracking-tight text-[var(--text)]">
            Focus Mode
          </h2>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-1">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => selectPreset(p.seconds)}
              className={cn(
                'rounded-md px-2.5 py-1 text-[14px] font-semibold transition-colors cursor-pointer',
                duration === p.seconds
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="my-6 text-center">
        <p className="tabular-nums text-[52px] font-bold leading-none tracking-tight text-[var(--text)]">
          {mins}:{secs}
        </p>
        <p className="mt-2 text-[14px] text-[var(--text-muted)]">
          {remaining === 0
            ? 'Session complete — take a short break.'
            : running
              ? 'Deep focus in progress'
              : 'Ready when you are'}
        </p>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--brand)] transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Button
          onClick={() => {
            if (remaining === 0) setRemaining(duration);
            setRunning((prev) => !prev);
          }}
          className="flex-1"
        >
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {running ? 'Pause' : remaining === 0 ? 'Restart' : 'Start focus'}
        </Button>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Reset timer"
          className="h-[46px] w-[46px]"
          onClick={() => {
            setRunning(false);
            setRemaining(duration);
          }}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>
    </section>
  );
}
