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
  PROJECT_STATUS_LABELS,
  ProjectStatus,
  type ProjectSummary,
} from '@taskflow/shared';
import { Button, Chip, TextField } from '@/components/ui';
import { isValidIsoDate, toDateInput } from '@/lib/format';
import { useTheme } from '@/providers/theme-provider';
import { radius } from '@/theme/colors';

export interface ProjectFormValues {
  name: string;
  description: string | null;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
}

export function ProjectFormModal({
  visible,
  onClose,
  onSubmit,
  project,
  loading = false,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
  project?: ProjectSummary | null;
  loading?: boolean;
}) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>(ProjectStatus.NOT_STARTED);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (project) {
      setName(project.name);
      setDescription(project.description ?? '');
      setStatus(project.status);
      setStartDate(toDateInput(project.startDate));
      setEndDate(toDateInput(project.endDate));
    } else {
      setName('');
      setDescription('');
      setStatus(ProjectStatus.NOT_STARTED);
      setStartDate('');
      setEndDate('');
    }
  }, [visible, project]);

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Project name is required');
      return;
    }
    if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
      setError('Dates must use YYYY-MM-DD format');
      return;
    }
    if (startDate.trim() && endDate.trim() && endDate.trim() < startDate.trim()) {
      setError('End date cannot be earlier than start date');
      return;
    }
    setError(null);
    await onSubmit({
      name: name.trim(),
      description: description.trim() || null,
      status,
      startDate: startDate.trim() || null,
      endDate: endDate.trim() || null,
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
              {project ? 'Edit project' : 'New project'}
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

            <TextField
              label="Project name"
              placeholder="e.g. Website Redesign"
              value={name}
              onChangeText={setName}
            />

            <TextField
              label="Description"
              placeholder="Optional description..."
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={[styles.label, { color: colors.textSecondary }]}>Status</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 14 }}
            >
              {Object.values(ProjectStatus).map((s) => (
                <Chip
                  key={s}
                  label={PROJECT_STATUS_LABELS[s]}
                  selected={status === s}
                  onPress={() => setStatus(s)}
                />
              ))}
            </ScrollView>

            <TextField
              label="Start date (YYYY-MM-DD)"
              placeholder="2026-12-01"
              value={startDate}
              onChangeText={setStartDate}
              autoCapitalize="none"
            />

            <TextField
              label="End date (YYYY-MM-DD)"
              placeholder="2027-01-31"
              value={endDate}
              onChangeText={setEndDate}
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
                label={project ? 'Save changes' : 'Create project'}
                onPress={() => void handleSave()}
                loading={loading}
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
    maxHeight: '88%',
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
