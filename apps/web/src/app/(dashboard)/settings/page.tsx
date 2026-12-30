'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { LogOut, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/feedback';
import { ApiClientError } from '@/lib/api/client';
import { usersApi } from '@/lib/api/users.api';
import { formatDate } from '@/lib/utils/cn';
import { profileSchema, type ProfileFormValues } from '@/lib/validation/schemas';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();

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
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
          Settings
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          Manage your profile details, appearance, and active session.
        </p>
      </div>

      {/* Profile Section */}
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[var(--text)]">Profile</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Your account is shared across TaskFlow Web and Android.
          </p>
        </div>
        <div className="p-5">
          {profileQuery.isLoading && !profile ? (
            <div className="space-y-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <form
              onSubmit={handleSubmit((values) => updateMutation.mutate(values))}
              className="space-y-4"
              noValidate
            >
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
                hint="Email address is read-only and uniquely identifies your account."
              >
                <Input
                  id="settings-email"
                  value={profile?.email ?? ''}
                  readOnly
                  disabled
                />
              </Field>

              {profile?.createdAt && (
                <p className="text-xs text-[var(--text-muted)]">
                  Member since {formatDate(profile.createdAt)}
                </p>
              )}

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  size="sm"
                  disabled={!isDirty}
                  loading={updateMutation.isPending}
                >
                  Save profile
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Appearance Section */}
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[var(--text)]">Appearance</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Choose your preferred color theme.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 p-5">
          <Button
            variant={theme === 'light' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTheme('light')}
          >
            <Sun className="h-3.5 w-3.5" />
            Light
          </Button>
          <Button
            variant={theme === 'dark' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTheme('dark')}
          >
            <Moon className="h-3.5 w-3.5" />
            Dark
          </Button>
        </div>
      </section>

      {/* Session Section */}
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">Session</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Revoke your current refresh session and sign out on this browser.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void logout()}>
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </section>
    </div>
  );
}
