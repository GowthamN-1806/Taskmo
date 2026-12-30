'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, LogOut, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/feedback';
import { Field, Input } from '@/components/ui/input';
import { ApiClientError } from '@/lib/api/client';
import { usersApi } from '@/lib/api/users.api';
import { cn, formatDate, getInitials } from '@/lib/utils/cn';
import { profileSchema, type ProfileFormValues } from '@/lib/validation/schemas';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => usersApi.getMe(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.fullName ?? '' },
  });

  useEffect(() => {
    if (profileQuery.data) {
      reset({ fullName: profileQuery.data.fullName });
    }
  }, [profileQuery.data, reset]);

  const updateMutation = useMutation({
    mutationFn: (values: ProfileFormValues) => usersApi.updateMe(values),
    onSuccess: (updated) => {
      updateUser(updated);
      reset({ fullName: updated.fullName });
      toast.success('Profile updated');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Failed to update profile');
    },
  });

  const profile = profileQuery.data ?? user;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-[var(--text)] sm:text-[28px]">
          Settings
        </h2>
        <p className="mt-0.5 text-[15px] text-[var(--text-muted)]">
          Manage your profile, appearance preferences, and active session.
        </p>
      </div>

      {/* Profile Section */}
      <section className="grid grid-cols-1 gap-6 border-t border-[var(--border-subtle)] pt-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h3 className="text-[15px] font-semibold text-[var(--text)]">Profile</h3>
          <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-muted)]">
            Your account is shared across Taskmo Web and Android.
          </p>
        </div>

        <div className="card-surface p-5 lg:col-span-8">
          {profileQuery.isLoading && !profile ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <form
              onSubmit={handleSubmit((values) => updateMutation.mutate(values))}
              className="space-y-5"
              noValidate
            >
              <div className="flex items-center gap-3.5 pb-4 border-b border-[var(--border-subtle)]">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[15px] font-semibold text-[var(--brand)] ring-1 ring-[var(--brand-border)]">
                  {getInitials(profile?.fullName ?? 'U')}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-[var(--text)]">
                    {profile?.fullName}
                  </p>
                  <p className="truncate text-[14px] text-[var(--text-muted)]">
                    {profile?.email}
                    {profile?.createdAt ? ` · Joined ${formatDate(profile.createdAt)}` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label="Full name"
                  htmlFor="settings-fullName"
                  error={errors.fullName?.message}
                >
                  <Input id="settings-fullName" {...register('fullName')} />
                </Field>

                <Field
                  label="Email address"
                  htmlFor="settings-email"
                  hint="Read-only account identifier."
                >
                  <Input
                    id="settings-email"
                    value={profile?.email ?? ''}
                    readOnly
                    disabled
                  />
                </Field>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  size="sm"
                  disabled={!isDirty}
                  loading={updateMutation.isPending}
                >
                  Save changes
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Appearance Section */}
      <section className="grid grid-cols-1 gap-6 border-t border-[var(--border-subtle)] pt-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h3 className="text-[15px] font-semibold text-[var(--text)]">Appearance</h3>
          <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-muted)]">
            Select how Taskmo looks on this browser.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={cn(
              'card-surface flex items-center justify-between p-4 text-left transition-colors cursor-pointer',
              theme === 'light'
                ? 'border-[var(--brand)] ring-1 ring-[var(--brand)]/25'
                : 'hover:border-[var(--border-strong)]',
            )}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700">
                <Sun className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[15px] font-semibold text-[var(--text)]">Light</p>
                <p className="text-[14px] text-[var(--text-muted)]">Crisp daylight surfaces</p>
              </div>
            </div>
            {theme === 'light' && <Check className="h-4 w-4 text-[var(--brand)]" />}
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={cn(
              'card-surface flex items-center justify-between p-4 text-left transition-colors cursor-pointer',
              theme === 'dark'
                ? 'border-[var(--brand)] ring-1 ring-[var(--brand)]/25'
                : 'hover:border-[var(--border-strong)]',
            )}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-200">
                <Moon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[15px] font-semibold text-[var(--text)]">Dark</p>
                <p className="text-[14px] text-[var(--text-muted)]">Low-contrast night mode</p>
              </div>
            </div>
            {theme === 'dark' && <Check className="h-4 w-4 text-[var(--brand)]" />}
          </button>
        </div>
      </section>

      {/* Session Section */}
      <section className="grid grid-cols-1 gap-6 border-t border-[var(--border-subtle)] pt-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h3 className="text-[15px] font-semibold text-[var(--text)]">Session</h3>
          <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-muted)]">
            Revoke your refresh session and sign out on this browser.
          </p>
        </div>

        <div className="card-surface flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between lg:col-span-8">
          <div>
            <p className="text-[15px] font-medium text-[var(--text)]">Active browser session</p>
            <p className="text-[14px] text-[var(--text-muted)]">
              Access token is held in memory; refresh token uses an HttpOnly cookie.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setLogoutOpen(true)}>
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false);
          void logout();
        }}
        title="Sign out of Taskmo?"
        description="Your current browser session will be revoked and you will need to sign in again."
        confirmLabel="Sign out"
      />
    </div>
  );
}
