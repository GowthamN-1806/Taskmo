import React, { useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TaskPriority,
  TaskStatus,
  type TaskItem,
} from '@taskflow/shared';
import { TaskFormModal, type TaskFormValues } from '@/components/task-form-modal';
import {
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  ScreenLoader,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api/client';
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
import { useTheme } from '@/providers/theme-provider';
import { radius } from '@/theme/colors';

export default function TasksScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [priority, setPriority] = useState<TaskPriority | ''>('');
  const [projectId, setProjectId] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects.options,
    queryFn: () => projectsApi.list({ limit: 100, sortBy: 'name', order: 'asc' }),
  });

  const tasksQuery = useQuery({
    queryKey: queryKeys.tasks.list({
      search: search.trim(),
      status,
      priority,
      projectId,
    }),
    queryFn: () =>
      tasksApi.list({
        search: search.trim() || undefined,
        status,
        priority,
        projectId: projectId || undefined,
        limit: 100,
        sortBy: 'updatedAt',
        order: 'desc',
      }),
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (values: TaskFormValues) => tasksApi.create(values),
    onSuccess: async () => {
      setModalVisible(false);
      await invalidate();
      Alert.alert('Success', 'Task created');
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to create task',
      );
    },
  });

  const updateMutation = useMutation<
    { res: TaskItem; silent: boolean },
    unknown,
    {
      id: string;
      payload: Parameters<typeof tasksApi.update>[1];
      silent?: boolean;
    },
    { snapshot: TaskUpdateSnapshot }
  >({
    mutationFn: ({ id, payload, silent = false }) =>
      tasksApi.update(id, payload).then((res) => ({ res, silent })),
    onMutate: async ({ id, payload }) => {
      pendingRef.current.add(id);
      setPendingTaskIds(new Set(pendingRef.current));
      const previousTask = findTaskInCaches(queryClient, id);
      const snapshot = await applyOptimisticTaskUpdate(queryClient, id, previousTask, payload);
      return { snapshot };
    },
    onSuccess: ({ res, silent }) => {
      replaceTaskInCaches(queryClient, res);
      setModalVisible(false);
      setEditing(null);
      if (!silent) Alert.alert('Success', 'Task updated');
    },
    onError: (err, _vars, ctx) => {
      restoreTaskUpdateSnapshot(queryClient, ctx?.snapshot);
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to update task',
      );
    },
    onSettled: (_data, _err, vars) => {
      pendingRef.current.delete(vars.id);
      setPendingTaskIds(new Set(pendingRef.current));
      if (pendingRef.current.size === 0) {
        void invalidate();
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: async () => {
      await invalidate();
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to delete task',
      );
    },
  });

  const projects = projectsQuery.data?.items ?? [];
  const items = tasksQuery.data?.items ?? [];
  const hasFilters = Boolean(search || status || priority || projectId);

  const clearFilters = () => {
    setSearch('');
    setStatus('');
    setPriority('');
    setProjectId('');
  };

  if (tasksQuery.isLoading) return <ScreenLoader />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View
        style={[
          styles.controls,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.searchRow,
            { backgroundColor: colors.bg, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={16} color={colors.textSubtle} />
          <TextInput
            placeholder="Search tasks..."
            placeholderTextColor={colors.textSubtle}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {hasFilters ? (
            <Pressable onPress={clearFilters} hitSlop={8}>
              <Text style={[styles.clearLink, { color: colors.brand }]}>Clear</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chip label="All Status" selected={status === ''} onPress={() => setStatus('')} />
          {Object.values(TaskStatus).map((s) => (
            <Chip
              key={s}
              label={TASK_STATUS_LABELS[s]}
              selected={status === s}
              onPress={() => setStatus(s)}
            />
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chip label="All Priority" selected={priority === ''} onPress={() => setPriority('')} />
          {Object.values(TaskPriority).map((p) => (
            <Chip
              key={p}
              label={TASK_PRIORITY_LABELS[p]}
              selected={priority === p}
              onPress={() => setPriority(p)}
            />
          ))}
        </ScrollView>

        {projects.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Chip label="All Projects" selected={projectId === ''} onPress={() => setProjectId('')} />
            {projects.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                selected={projectId === p.id}
                onPress={() => setProjectId(p.id)}
              />
            ))}
          </ScrollView>
        )}

        <Button
          label="+ New Task"
          disabled={projects.length === 0}
          onPress={() => {
            setEditing(null);
            setModalVisible(true);
          }}
        />
      </View>

      {tasksQuery.isError && (
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <ErrorBanner
            message={
              tasksQuery.error instanceof ApiClientError
                ? tasksQuery.error.message
                : 'Failed to load tasks.'
            }
            onRetry={() => void tasksQuery.refetch()}
          />
        </View>
      )}

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={tasksQuery.isRefetching}
            onRefresh={() => void tasksQuery.refetch()}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="checkbox-outline"
            title={hasFilters ? 'No matching tasks' : 'No tasks yet'}
            description={
              projects.length === 0
                ? 'Create a project first before adding tasks.'
                : hasFilters
                  ? 'Try clearing your active filters.'
                  : 'Create your first task to start tracking work.'
            }
            actionLabel={hasFilters ? 'Clear filters' : undefined}
            onAction={hasFilters ? clearFilters : undefined}
          />
        }
        renderItem={({ item }) => {
          const completed = item.status === TaskStatus.COMPLETED;
          const overdue = isOverdue(item.dueDate, item.status);
          return (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.taskRow}>
                <Pressable
                  hitSlop={8}
                  disabled={pendingTaskIds.has(item.id)}
                  accessibilityState={{ checked: completed, busy: pendingTaskIds.has(item.id) }}
                  style={{ opacity: pendingTaskIds.has(item.id) ? 0.6 : 1 }}
                  onPress={() => {
                    if (pendingRef.current.has(item.id)) return;
                    updateMutation.mutate({
                      id: item.id,
                      payload: {
                        status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
                      },
                      silent: true,
                    });
                  }}
                >
                  <Ionicons
                    name={completed ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={completed ? colors.success : colors.textSubtle}
                  />
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.cardTitle,
                      { color: completed ? colors.textMuted : colors.text },
                      completed && styles.completed,
                    ]}
                    numberOfLines={2}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      styles.metaText,
                      { color: overdue ? colors.danger : colors.textMuted },
                      overdue && { fontWeight: '600' },
                    ]}
                  >
                    {item.project?.name ?? 'Project'} · Due {formatDate(item.dueDate)}
                    {overdue ? ' · Overdue' : ''}
                  </Text>
                </View>
              </View>
              <View
                style={[styles.cardFooter, { borderTopColor: colors.borderSubtle }]}
              >
                <View style={styles.badges}>
                  <TaskPriorityBadge priority={item.priority} />
                  <TaskStatusBadge status={item.status} />
                </View>
                <View style={styles.iconActions}>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      setEditing(item);
                      setModalVisible(true);
                    }}
                  >
                    <Ionicons name="pencil-outline" size={16} color={colors.textMuted} />
                  </Pressable>
                  <Pressable
                    hitSlop={8}
                    onPress={() =>
                      Alert.alert('Delete task?', `Delete "${item.name}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => deleteMutation.mutate(item.id),
                        },
                      ])
                    }
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </Pressable>
                </View>
              </View>
            </View>
          );
        }}
      />

      <TaskFormModal
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditing(null);
        }}
        projects={projects}
        task={editing}
        loading={createMutation.isPending || updateMutation.isPending}
        onSubmit={async (values) => {
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, payload: values });
          } else {
            await createMutation.mutateAsync(values);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  controls: {
    padding: 16,
    gap: 8,
    borderBottomWidth: 1,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, fontSize: 14 },
  clearLink: { fontSize: 14, fontWeight: '600' },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
  },
  taskRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
  completed: { textDecorationLine: 'line-through' },
  metaText: { fontSize: 14, marginTop: 3 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconActions: { flexDirection: 'row', gap: 16 },
});
