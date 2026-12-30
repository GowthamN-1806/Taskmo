import React, { useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TaskStatus, type TaskItem } from '@taskflow/shared';
import {
  ProjectFormModal,
  type ProjectFormValues,
} from '@/components/project-form-modal';
import { TaskFormModal, type TaskFormValues } from '@/components/task-form-modal';
import {
  Button,
  EmptyState,
  ErrorBanner,
  ProjectStatusBadge,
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

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const projectId = String(id ?? '');
  const router = useRouter();
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const projectQuery = useQuery({
    queryKey: queryKeys.projects.detail(projectId),
    queryFn: () => projectsApi.getById(projectId),
    enabled: Boolean(projectId),
  });

  const tasksQuery = useQuery({
    queryKey: queryKeys.tasks.list({ projectId }),
    queryFn: () => tasksApi.list({ projectId, limit: 100, sortBy: 'createdAt', order: 'desc' }),
    enabled: Boolean(projectId),
  });

  const projectOptionsQuery = useQuery({
    queryKey: queryKeys.projects.options,
    queryFn: () => projectsApi.list({ limit: 100, sortBy: 'name', order: 'asc' }),
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ]);
  };

  const updateProjectMutation = useMutation({
    mutationFn: (values: ProjectFormValues) => projectsApi.update(projectId, values),
    onSuccess: async () => {
      setEditProjectOpen(false);
      await invalidateAll();
      Alert.alert('Success', 'Project updated');
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to update project',
      );
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: () => projectsApi.remove(projectId),
    onSuccess: async () => {
      await invalidateAll();
      router.back();
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to delete project',
      );
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: (values: TaskFormValues) => tasksApi.create(values),
    onSuccess: async () => {
      setTaskModalOpen(false);
      await invalidateAll();
      Alert.alert('Success', 'Task created');
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to create task',
      );
    },
  });

  const updateTaskMutation = useMutation<
    TaskItem,
    unknown,
    { taskId: string; payload: Parameters<typeof tasksApi.update>[1] },
    { snapshot: TaskUpdateSnapshot }
  >({
    mutationFn: ({ taskId, payload }) => tasksApi.update(taskId, payload),
    onMutate: async ({ taskId, payload }) => {
      pendingRef.current.add(taskId);
      setPendingTaskIds(new Set(pendingRef.current));
      const previousTask = findTaskInCaches(queryClient, taskId);
      const snapshot = await applyOptimisticTaskUpdate(queryClient, taskId, previousTask, payload);
      return { snapshot };
    },
    onSuccess: (updated) => {
      replaceTaskInCaches(queryClient, updated);
      setTaskModalOpen(false);
      setEditingTask(null);
    },
    onError: (err, _vars, ctx) => {
      restoreTaskUpdateSnapshot(queryClient, ctx?.snapshot);
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to update task',
      );
    },
    onSettled: (_data, _err, vars) => {
      pendingRef.current.delete(vars.taskId);
      setPendingTaskIds(new Set(pendingRef.current));
      if (pendingRef.current.size === 0) {
        void invalidateAll();
      }
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) => tasksApi.remove(taskId),
    onSuccess: async () => {
      await invalidateAll();
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to delete task',
      );
    },
  });

  if (projectQuery.isLoading) return <ScreenLoader />;

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <View style={{ padding: 16 }}>
          <ErrorBanner
            message={
              projectQuery.error instanceof ApiClientError
                ? projectQuery.error.message
                : 'Project not found.'
            }
            onRetry={() => void projectQuery.refetch()}
          />
        </View>
      </View>
    );
  }

  const project = projectQuery.data;
  const tasks = tasksQuery.data?.items ?? [];
  const total = project.taskCount ?? tasks.length;
  const done =
    project.completedTaskCount ??
    tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
  const remaining = Math.max(0, total - done);
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={projectQuery.isRefetching || tasksQuery.isRefetching}
            onRefresh={() =>
              void Promise.all([projectQuery.refetch(), tasksQuery.refetch()])
            }
          />
        }
        ListHeaderComponent={
          <View style={{ marginBottom: 14 }}>
            <View
              style={[
                styles.headerCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {project.name}
                </Text>
                <ProjectStatusBadge status={project.status} />
              </View>
              {project.description ? (
                <Text style={[styles.desc, { color: colors.textMuted }]}>
                  {project.description}
                </Text>
              ) : null}
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {formatDate(project.startDate)} → {formatDate(project.endDate)}
              </Text>

              <View
                style={[styles.kpiStrip, { borderTopColor: colors.borderSubtle }]}
              >
                <View style={styles.kpiItem}>
                  <Text style={[styles.kpiVal, { color: colors.text }]}>{total}</Text>
                  <Text style={[styles.kpiLab, { color: colors.textMuted }]}>Total</Text>
                </View>
                <View style={styles.kpiItem}>
                  <Text style={[styles.kpiVal, { color: colors.success }]}>{done}</Text>
                  <Text style={[styles.kpiLab, { color: colors.textMuted }]}>Done</Text>
                </View>
                <View style={styles.kpiItem}>
                  <Text style={[styles.kpiVal, { color: colors.text }]}>{remaining}</Text>
                  <Text style={[styles.kpiLab, { color: colors.textMuted }]}>Left</Text>
                </View>
                <View style={styles.kpiItem}>
                  <Text style={[styles.kpiVal, { color: colors.brand }]}>{pct}%</Text>
                  <Text style={[styles.kpiLab, { color: colors.textMuted }]}>Progress</Text>
                </View>
              </View>

              <View style={[styles.track, { backgroundColor: colors.surfaceSubtle }]}>
                <View
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    backgroundColor: colors.brand,
                    borderRadius: 999,
                  }}
                />
              </View>

              <View style={styles.headerActions}>
                <Button
                  label="Edit"
                  variant="secondary"
                  onPress={() => setEditProjectOpen(true)}
                  style={{ flex: 1 }}
                />
                <Button
                  label="Delete"
                  variant="danger"
                  onPress={() =>
                    Alert.alert(
                      'Delete project?',
                      `"${project.name}" and its tasks will be permanently deleted.`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => deleteProjectMutation.mutate(),
                        },
                      ],
                    )
                  }
                  style={{ flex: 1 }}
                />
              </View>
            </View>

            <View style={styles.tasksHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Tasks ({tasks.length})
              </Text>
              <Button
                label="+ Add task"
                onPress={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                style={{ height: 36, paddingHorizontal: 14 }}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="checkbox-outline"
            title="No tasks yet"
            description="Add a task under this project to start tracking work."
            actionLabel="Add task"
            onAction={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          />
        }
        renderItem={({ item }) => {
          const completed = item.status === TaskStatus.COMPLETED;
          const overdue = isOverdue(item.dueDate, item.status);
          return (
            <View
              style={[
                styles.taskCard,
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
                    updateTaskMutation.mutate({
                      taskId: item.id,
                      payload: {
                        status: completed ? TaskStatus.PENDING : TaskStatus.COMPLETED,
                      },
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
                      styles.taskTitle,
                      { color: completed ? colors.textMuted : colors.text },
                      completed && styles.taskCompleted,
                    ]}
                    numberOfLines={2}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      styles.taskMeta,
                      { color: overdue ? colors.danger : colors.textMuted },
                      overdue && { fontWeight: '600' },
                    ]}
                  >
                    Due {formatDate(item.dueDate)}
                    {overdue ? ' · Overdue' : ''}
                  </Text>
                </View>
              </View>
              <View
                style={[styles.taskFooter, { borderTopColor: colors.borderSubtle }]}
              >
                <View style={styles.badges}>
                  <TaskPriorityBadge priority={item.priority} />
                  <TaskStatusBadge status={item.status} />
                </View>
                <View style={styles.iconActions}>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      setEditingTask(item);
                      setTaskModalOpen(true);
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
                          onPress: () => deleteTaskMutation.mutate(item.id),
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

      <ProjectFormModal
        visible={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        project={project}
        loading={updateProjectMutation.isPending}
        onSubmit={async (values) => {
          await updateProjectMutation.mutateAsync(values);
        }}
      />

      <TaskFormModal
        visible={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        projects={projectOptionsQuery.data?.items ?? [project]}
        defaultProjectId={projectId}
        task={editingTask}
        loading={createTaskMutation.isPending || updateTaskMutation.isPending}
        onSubmit={async (values) => {
          if (editingTask) {
            await updateTaskMutation.mutateAsync({
              taskId: editingTask.id,
              payload: values,
            });
            Alert.alert('Success', 'Task updated');
          } else {
            await createTaskMutation.mutateAsync(values);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  headerCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { flex: 1, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  desc: { fontSize: 15, marginTop: 8, lineHeight: 22 },
  meta: { fontSize: 14, marginTop: 6 },
  kpiStrip: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  kpiItem: { flex: 1, alignItems: 'center' },
  kpiVal: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  kpiLab: { fontSize: 13, marginTop: 2 },
  track: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 12,
  },
  headerActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  tasksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  taskCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 10,
  },
  taskRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  taskTitle: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
  taskCompleted: { textDecorationLine: 'line-through' },
  taskMeta: { fontSize: 14, marginTop: 3 },
  taskFooter: {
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
