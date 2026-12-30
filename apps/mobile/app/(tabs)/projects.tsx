import React, { useState } from 'react';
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
import { useRouter } from 'expo-router';
import {
  PROJECT_STATUS_LABELS,
  ProjectStatus,
  type ProjectSummary,
} from '@taskflow/shared';
import {
  ProjectFormModal,
  type ProjectFormValues,
} from '@/components/project-form-modal';
import {
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  ProjectStatusBadge,
  ScreenLoader,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api/client';
import { projectsApi } from '@/lib/api/projects.api';
import { formatDate } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { useTheme } from '@/providers/theme-provider';
import { radius } from '@/theme/colors';

export default function ProjectsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<ProjectSummary | null>(null);

  const projectsQuery = useQuery({
    queryKey: queryKeys.projects.list({ search: search.trim(), status }),
    queryFn: () =>
      projectsApi.list({
        search: search.trim() || undefined,
        status,
        limit: 50,
        sortBy: 'updatedAt',
        order: 'desc',
      }),
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (values: ProjectFormValues) => projectsApi.create(values),
    onSuccess: async () => {
      setModalVisible(false);
      await invalidate();
      Alert.alert('Success', 'Project created');
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to create project',
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ProjectFormValues }) =>
      projectsApi.update(id, values),
    onSuccess: async () => {
      setModalVisible(false);
      setEditing(null);
      await invalidate();
      Alert.alert('Success', 'Project updated');
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to update project',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => projectsApi.remove(id),
    onSuccess: async () => {
      await invalidate();
      Alert.alert('Deleted', 'Project removed');
    },
    onError: (err) => {
      Alert.alert(
        'Error',
        err instanceof ApiClientError ? err.message : 'Failed to delete project',
      );
    },
  });

  const confirmDelete = (project: ProjectSummary) => {
    Alert.alert(
      'Delete project?',
      `"${project.name}" and all tasks inside it will be permanently deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteMutation.mutate(project.id),
        },
      ],
    );
  };

  if (projectsQuery.isLoading) return <ScreenLoader />;

  const items = projectsQuery.data?.items ?? [];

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
            placeholder="Search projects..."
            placeholderTextColor={colors.textSubtle}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={colors.textSubtle} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chip label="All" selected={status === ''} onPress={() => setStatus('')} />
          {Object.values(ProjectStatus).map((s) => (
            <Chip
              key={s}
              label={PROJECT_STATUS_LABELS[s]}
              selected={status === s}
              onPress={() => setStatus(s)}
            />
          ))}
        </ScrollView>

        <Button
          label="+ New Project"
          onPress={() => {
            setEditing(null);
            setModalVisible(true);
          }}
        />
      </View>

      {projectsQuery.isError && (
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <ErrorBanner
            message={
              projectsQuery.error instanceof ApiClientError
                ? projectsQuery.error.message
                : 'Failed to load projects.'
            }
            onRetry={() => void projectsQuery.refetch()}
          />
        </View>
      )}

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={projectsQuery.isRefetching}
            onRefresh={() => void projectsQuery.refetch()}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="folder-open-outline"
            title={search || status ? 'No matching projects' : 'No projects yet'}
            description="Create a project to organize your tasks."
            actionLabel={search || status ? 'Clear filters' : 'New project'}
            onAction={() => {
              if (search || status) {
                setSearch('');
                setStatus('');
              } else {
                setEditing(null);
                setModalVisible(true);
              }
            }}
          />
        }
        renderItem={({ item }) => {
          const total = item.taskCount ?? 0;
          const done = item.completedTaskCount ?? 0;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          return (
            <Pressable
              onPress={() => router.push(`/project/${item.id}`)}
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.cardTop}>
                <Text
                  style={[styles.cardTitle, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                <ProjectStatusBadge status={item.status} />
              </View>
              {item.description ? (
                <Text
                  style={[styles.cardDesc, { color: colors.textMuted }]}
                  numberOfLines={2}
                >
                  {item.description}
                </Text>
              ) : null}

              <View style={styles.progressRow}>
                <View
                  style={[styles.track, { backgroundColor: colors.surfaceSubtle }]}
                >
                  <View
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      backgroundColor: colors.brand,
                      borderRadius: 999,
                    }}
                  />
                </View>
                <Text style={[styles.pct, { color: colors.textMuted }]}>
                  {done}/{total} ({pct}%)
                </Text>
              </View>

              <View
                style={[styles.cardFooter, { borderTopColor: colors.borderSubtle }]}
              >
                <Text style={[styles.metaText, { color: colors.textMuted }]}>
                  Due {formatDate(item.endDate)}
                </Text>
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
                  <Pressable hitSlop={8} onPress={() => confirmDelete(item)}>
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </Pressable>
                </View>
              </View>
            </Pressable>
          );
        }}
      />

      <ProjectFormModal
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditing(null);
        }}
        project={editing}
        loading={createMutation.isPending || updateMutation.isPending}
        onSubmit={async (values) => {
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, values });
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
    gap: 10,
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
  list: { padding: 16, gap: 12, paddingBottom: 32 },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 15,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '600' },
  cardDesc: { fontSize: 15, marginTop: 6, lineHeight: 22 },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  track: { flex: 1, height: 6, borderRadius: 999, overflow: 'hidden' },
  pct: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  metaText: { fontSize: 14 },
  iconActions: { flexDirection: 'row', gap: 16 },
});
