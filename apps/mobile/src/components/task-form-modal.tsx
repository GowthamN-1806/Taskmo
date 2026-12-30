import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TaskPriority,
  TaskStatus,
  type ProjectSummary,
  type TaskItem,
} from '@taskflow/shared';
import { Button, Chip, TextField } from '@/components/ui';
import { isValidIsoDate, toDateInput } from '@/lib/format';
import { useTheme } from '@/providers/theme-provider';
import { radius } from '@/theme/colors';

export interface TaskFormValues {
  projectId: string;
  name: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
}

export function TaskFormModal({
  visible,
  onClose,
  onSubmit,
  projects,
  defaultProjectId,
  task,
  loading = false,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (values: TaskFormValues) => Promise<void>;
  projects: ProjectSummary[];
  defaultProjectId?: string;
  task?: TaskItem | null;
  loading?: boolean;
}) {
  const { colors } = useTheme();
  const [projectId, setProjectId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [status, setStatus] = useState<TaskStatus>(TaskStatus.PENDING);
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (task) {
      setProjectId(task.projectId);
      setName(task.name);
      setDescription(task.description ?? '');
      setPriority(task.priority);
      setStatus(task.status);
      setDueDate(toDateInput(task.dueDate));
    } else {
      setProjectId(defaultProjectId ?? projects[0]?.id ?? '');
      setName('');
      setDescription('');
      setPriority(TaskPriority.MEDIUM);
      setStatus(TaskStatus.PENDING);
      setDueDate('');
    }
  }, [visible, task, defaultProjectId, projects]);

  const handleSave = async () => {
    if (!projectId) {
      setError('Please select a project');
      return;
    }
    if (!name.trim()) {
      setError('Task name is required');
      return;
    }
    if (!isValidIsoDate(dueDate)) {
      setError('Due date must use YYYY-MM-DD format');
      return;
    }
    setError(null);
    await onSubmit({
      projectId,
      name: name.trim(),
      description: description.trim() || null,
      priority,
      status,
      dueDate: dueDate.trim() || null,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
            <Text style={[styles.title, { color: colors.text }]}>
              {task ? 'Edit task' : 'New task'}
            </Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 14 }}>
            {error ? (
              <Text
                style={[
                  styles.formError,
                  {
                    color: colors.dangerText,
                    backgroundColor: colors.dangerBg,
                    borderColor: colors.dangerBorder,
                  },
                ]}
              >
                {error}
              </Text>
            ) : null}

            <Text style={[styles.label, { color: colors.textSecondary }]}>Project</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 14 }}
            >
              {projects.map((p) => (
                <Chip
                  key={p.id}
                  label={p.name}
                  selected={projectId === p.id}
                  onPress={() => setProjectId(p.id)}
                />
              ))}
            </ScrollView>

            <TextField
              label="Task name"
              placeholder="e.g. Implement pull-to-refresh"
              value={name}
              onChangeText={setName}
            />

            <TextField
              label="Description"
              placeholder="Optional notes..."
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={[styles.label, { color: colors.textSecondary }]}>Priority</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 14 }}
            >
              {Object.values(TaskPriority).map((p) => (
                <Chip
                  key={p}
                  label={TASK_PRIORITY_LABELS[p]}
                  selected={priority === p}
                  onPress={() => setPriority(p)}
                />
              ))}
            </ScrollView>

            <Text style={[styles.label, { color: colors.textSecondary }]}>Status</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 14 }}
            >
              {Object.values(TaskStatus).map((s) => (
                <Chip
                  key={s}
                  label={TASK_STATUS_LABELS[s]}
                  selected={status === s}
                  onPress={() => setStatus(s)}
                />
              ))}
            </ScrollView>

            <TextField
              label="Due date (YYYY-MM-DD)"
              placeholder="2027-01-15"
              value={dueDate}
              onChangeText={setDueDate}
              autoCapitalize="none"
            />

            <View style={styles.actions}>
              <Button
                label="Cancel"
                variant="secondary"
                onPress={onClose}
                disabled={loading}
                style={{ flex: 1 }}
              />
              <Button
                label={task ? 'Save changes' : 'Create task'}
                onPress={() => void handleSave()}
                loading={loading}
                disabled={projects.length === 0}
                style={{ flex: 1 }}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  formError: {
    fontSize: 14,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
});
