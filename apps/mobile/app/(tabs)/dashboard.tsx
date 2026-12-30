import React, { useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { TaskStatus } from '@taskflow/shared';
import {
  ErrorBanner,
  ProjectStatusBadge,
  ScreenLoader,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api/client';
import { dashboardApi } from '@/lib/api/dashboard.api';
import { projectsApi } from '@/lib/api/projects.api';
import { tasksApi } from '@/lib/api/tasks.api';
import { formatDate, isOverdue } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import {
  applyOptimisticTaskUpdate,
  findTaskInCaches,
  replaceTaskInCaches,
  restoreTaskUpdateSnapshot,
  type TaskUpdateSnapshot,
} from '@/lib/task-cache';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';
import { radius, typeScale } from '@/theme/colors';

export default function DashboardScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const summaryQuery = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => dashboardApi.getSummary(),
  });

  const recentProjectsQuery = useQuery({
    queryKey: queryKeys.projects.list({ scope: 'recent' }),
    queryFn: () => projectsApi.list({ page: 1, limit: 3, sortBy: 'updatedAt', order: 'desc' }),
  });

  const recentTasksQuery = useQuery({
    queryKey: queryKeys.tasks.list({ scope: 'recent' }),
    queryFn: () => tasksApi.list({ page: 1, limit: 5, sortBy: 'dueDate', order: 'asc' }),
  });

  const toggleMutation = useMutation<
    import('@taskflow/shared').TaskItem,
    unknown,
    { id: string; completed: boolean },
    { snapshot: TaskUpdateSnapshot }
  >({
    mutationFn: ({ id, completed }) =>
      tasksApi.update(id, {
        status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
      }),
    onMutate: async ({ id, completed }) => {
      pendingRef.current.add(id);
      setPendingTaskIds(new Set(pendingRef.current));
      const previousTask = findTaskInCaches(queryClient, id);
      const snapshot = await applyOptimisticTaskUpdate(queryClient, id, previousTask, {
        status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
      });
      return { snapshot };
    },
    onSuccess: (updated) => {
      replaceTaskInCaches(queryClient, updated);
    },
    onError: (err, _vars, ctx) => {
      restoreTaskUpdateSnapshot(queryClient, ctx?.snapshot);
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to update task.',
      );
    },
    onSettled: (_data, _err, vars) => {
      pendingRef.current.delete(vars.id);
      setPendingTaskIds(new Set(pendingRef.current));
      if (pendingRef.current.size === 0) {
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
          queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all }),
        ]);
      }
    },
  });

  const isRefreshing =
    summaryQuery.isRefetching ||
    recentProjectsQuery.isRefetching ||
    recentTasksQuery.isRefetching;

  const onRefresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all }),
    ]);
  };

  if (summaryQuery.isLoading) return <ScreenLoader />;

  const summary = summaryQuery.data;
  const totalTasks = summary?.totalTasks ?? 0;
  const completedTasks = summary?.completedTasks ?? 0;
  const inProgressTasks = summary?.inProgressTasks ?? 0;
  const pendingTasks = summary?.pendingTasks ?? 0;
  const completionPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const inProgressPct =
    totalTasks > 0 ? Math.round((inProgressTasks / totalTasks) * 100) : 0;
  const pendingPct =
    totalTasks > 0 ? Math.max(0, 100 - completionPct - inProgressPct) : 0;

  const firstName = user?.fullName.split(' ')[0] ?? 'there';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={() => void onRefresh()} />
      }
    >
      <View style={styles.welcome}>
        <Text style={[styles.welcomeTitle, { color: colors.text }]}>
          Welcome, {firstName}
        </Text>
        <Text style={[styles.welcomeSubtitle, { color: colors.textMuted }]}>
          Pull down anytime to sync with Taskmo Web.
        </Text>
      </View>

      {summaryQuery.isError && (
        <ErrorBanner
          message={
            summaryQuery.error instanceof ApiClientError
              ? summaryQuery.error.message
              : 'Failed to load dashboard.'
          }
          onRetry={() => void summaryQuery.refetch()}
        />
      )}

      {/* Stat Grid */}
      <View style={styles.grid}>
        {[
          {
            label: 'Total Projects',
            value: summary?.totalProjects ?? 0,
            sub: `${summary?.inProgressProjects ?? 0} in progress`,
            icon: 'folder-outline' as const,
            tint: colors.textSecondary,
            bg: colors.surfaceSubtle,
          },
          {
            label: 'Total Tasks',
            value: totalTasks,
            sub: `${inProgressTasks} in progress`,
            icon: 'checkbox-outline' as const,
            tint: colors.brand,
            bg: colors.brandSoft,
          },
          {
            label: 'Completed',
            value: completedTasks,
            sub: `${completionPct}% done`,
            icon: 'checkmark-circle-outline' as const,
            tint: colors.success,
            bg: colors.successBg,
          },
          {
            label: 'Pending',
            value: pendingTasks,
            sub: 'Awaiting start',
            icon: 'time-outline' as const,
            tint: colors.warning,
            bg: colors.warningBg,
          },
        ].map((card) => (
          <View
            key={card.label}
            style={[
              styles.statCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                {card.label}
              </Text>
              <View style={[styles.iconWell, { backgroundColor: card.bg }]}>
                <Ionicons name={card.icon} size={14} color={card.tint} />
              </View>
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {card.value}
            </Text>
            <Text style={[styles.statSub, { color: colors.textMuted }]}>
              {card.sub}
            </Text>
          </View>
        ))}
      </View>

      {/* Segmented Progress Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Task progress
          </Text>
          <Text style={[styles.pctText, { color: colors.text }]}>
            {completionPct}%
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
          {completionPct > 0 ? (
            <View
              style={{
                width: `${completionPct}%`,
                height: '100%',
                backgroundColor: colors.success,
              }}
            />
          ) : null}
          {inProgressPct > 0 ? (
            <View
              style={{
                width: `${inProgressPct}%`,
                height: '100%',
                backgroundColor: colors.brand,
              }}
            />
          ) : null}
          {pendingPct > 0 && totalTasks > 0 ? (
            <View
              style={{
                width: `${pendingPct}%`,
                height: '100%',
                backgroundColor: colors.borderStrong,
              }}
            />
          ) : null}
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.success }]} />
            <Text style={[styles.legendText, { color: colors.textMuted }]}>
              Done {completedTasks}
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.brand }]} />
            <Text style={[styles.legendText, { color: colors.textMuted }]}>
              Active {inProgressTasks}
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.borderStrong }]} />
            <Text style={[styles.legendText, { color: colors.textMuted }]}>
              Pending {pendingTasks}
            </Text>
          </View>
        </View>
      </View>

      {/* Quick Navigation */}
      <View style={styles.quickRow}>
        <Pressable
          style={[
            styles.quickBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() => router.push('/(tabs)/projects')}
        >
          <Ionicons name="folder-outline" size={16} color={colors.brand} />
          <Text style={[styles.quickText, { color: colors.text }]}>Projects</Text>
        </Pressable>
        <Pressable
          style={[
            styles.quickBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() => router.push('/(tabs)/tasks')}
        >
          <Ionicons name="checkbox-outline" size={16} color={colors.brand} />
          <Text style={[styles.quickText, { color: colors.text }]}>Tasks</Text>
        </Pressable>
      </View>

      {/* Recent Projects */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Recent projects
        </Text>
        <Pressable onPress={() => router.push('/(tabs)/projects')}>
          <Text style={[styles.sectionLink, { color: colors.brand }]}>
            View all
          </Text>
        </Pressable>
      </View>
      <View
        style={[
          styles.listCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {(recentProjectsQuery.data?.items.length ?? 0) === 0 ? (
          <Text style={[styles.emptyInline, { color: colors.textMuted }]}>
            No projects yet.
          </Text>
        ) : (
          recentProjectsQuery.data?.items.map((p, idx) => {
            const pTotal = p.taskCount ?? 0;
            const pDone = p.completedTaskCount ?? 0;
            const pPct = pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0;
            return (
              <Pressable
                key={p.id}
                onPress={() => router.push(`/project/${p.id}`)}
                style={[
                  styles.projRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text
                    style={[styles.itemTitle, { color: colors.text, flex: 1, marginRight: 8 }]}
                    numberOfLines={1}
                  >
                    {p.name}
                  </Text>
                  <ProjectStatusBadge status={p.status} />
                </View>
                <View style={styles.miniProgressRow}>
                  <View
                    style={[styles.miniTrack, { backgroundColor: colors.surfaceSubtle }]}
                  >
                    <View
                      style={{
                        width: `${pPct}%`,
                        height: '100%',
                        backgroundColor: colors.brand,
                        borderRadius: 999,
                      }}
                    />
                  </View>
                  <Text style={[styles.itemSub, { color: colors.textMuted }]}>
                    {pDone}/{pTotal}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </View>

      {/* Upcoming Tasks */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Upcoming tasks
        </Text>
        <Pressable onPress={() => router.push('/(tabs)/tasks')}>
          <Text style={[styles.sectionLink, { color: colors.brand }]}>
            View all
          </Text>
        </Pressable>
      </View>
      <View
        style={[
          styles.listCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {(recentTasksQuery.data?.items.length ?? 0) === 0 ? (
          <Text style={[styles.emptyInline, { color: colors.textMuted }]}>
            No tasks yet.
          </Text>
        ) : (
          recentTasksQuery.data?.items.map((t, idx) => {
            const completed = t.status === TaskStatus.COMPLETED;
            const overdue = isOverdue(t.dueDate, t.status);
            return (
              <View
                key={t.id}
                style={[
                  styles.listRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
                ]}
              >
                <Pressable
                  hitSlop={8}
                  disabled={pendingTaskIds.has(t.id)}
                  accessibilityState={{ checked: completed, busy: pendingTaskIds.has(t.id) }}
                  onPress={() => {
                    if (pendingRef.current.has(t.id)) return;
                    toggleMutation.mutate({ id: t.id, completed });
                  }}
                  style={{ marginRight: 10, opacity: pendingTaskIds.has(t.id) ? 0.6 : 1 }}
                >
                  <Ionicons
                    name={completed ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={completed ? colors.success : colors.textSubtle}
                  />
                </Pressable>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text
                    style={[
                      styles.itemTitle,
                      { color: completed ? colors.textMuted : colors.text },
                      completed && { textDecorationLine: 'line-through' },
                    ]}
                    numberOfLines={1}
                  >
                    {t.name}
                  </Text>
                  <Text
                    style={[
                      styles.itemSub,
                      { color: overdue ? colors.danger : colors.textMuted },
                    ]}
                  >
                    {t.project?.name ?? 'Project'} · Due {formatDate(t.dueDate)}
                    {overdue ? ' · Overdue' : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <TaskPriorityBadge priority={t.priority} />
                  <TaskStatusBadge status={t.status} />
                </View>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  welcome: { marginBottom: 16 },
  welcomeTitle: {
    fontSize: typeScale.pageHeading,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  welcomeSubtitle: { fontSize: typeScale.supporting, marginTop: 2 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statCard: {
    width: '48.5%',
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 10,
  },
  iconWell: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: { fontSize: 14, fontWeight: '500' },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    marginTop: 8,
    fontVariant: ['tabular-nums'],
  },
  statSub: { fontSize: 13, marginTop: 2 },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 14, fontWeight: '600' },
  pctText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  progressTrack: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 999,
    marginTop: 10,
    overflow: 'hidden',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 10,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'] },
  quickRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  quickText: { fontSize: 15, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 4,
  },
  sectionTitle: { fontSize: typeScale.sectionHeading, fontWeight: '700' },
  sectionLink: { fontSize: 14, fontWeight: '600' },
  listCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    marginBottom: 18,
    overflow: 'hidden',
  },
  projRow: { padding: 14 },
  miniProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  miniTrack: { flex: 1, height: 6, borderRadius: 999, overflow: 'hidden' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  itemTitle: { fontSize: 14, fontWeight: '600' },
  itemSub: { fontSize: 14, marginTop: 2 },
  emptyInline: { padding: 18, fontSize: 15, textAlign: 'center' },
});
