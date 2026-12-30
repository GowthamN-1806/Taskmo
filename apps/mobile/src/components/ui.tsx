import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  PROJECT_STATUS_LABELS,
  ProjectStatus,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TaskPriority,
  TaskStatus,
} from '@taskflow/shared';
import { useTheme } from '@/providers/theme-provider';
import { radius, typeScale } from '@/theme/colors';

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;
  const bg =
    variant === 'primary'
      ? colors.accent
      : variant === 'danger'
        ? colors.danger
        : variant === 'secondary'
          ? colors.surface
          : 'transparent';
  const textColor =
    variant === 'primary'
      ? colors.accentFg
      : variant === 'danger'
        ? '#ffffff'
        : colors.text;
  const borderColor = variant === 'secondary' ? colors.border : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading && (
        <ActivityIndicator
          size="small"
          color={textColor}
          style={{ marginRight: 8 }}
        />
      )}
      <Text style={[styles.buttonText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

export function TextField({
  label,
  error,
  hint,
  ...props
}: TextInputProps & {
  label: string;
  error?: string | null;
  hint?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={colors.textSubtle}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: props.editable === false ? colors.surfaceSubtle : colors.surface,
            borderColor: error ? colors.danger : colors.border,
          },
          props.multiline && styles.textArea,
        ]}
        {...props}
      />
      {hint && !error ? (
        <Text style={[styles.fieldHint, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}
      {error ? (
        <Text style={[styles.fieldError, { color: colors.danger }]}>{error}</Text>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
        },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          { color: selected ? colors.accentFg : colors.textMuted },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { colors } = useTheme();
  const palette =
    status === ProjectStatus.COMPLETED
      ? { bg: colors.successBg, border: colors.successBorder, text: colors.successText, dot: colors.success }
      : status === ProjectStatus.IN_PROGRESS
        ? { bg: colors.infoBg, border: colors.infoBorder, text: colors.infoText, dot: colors.info }
        : { bg: colors.surfaceSubtle, border: colors.border, text: colors.textMuted, dot: colors.textSubtle };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <View style={[styles.badgeDot, { backgroundColor: palette.dot }]} />
      <Text style={[styles.badgeText, { color: palette.text }]}>
        {PROJECT_STATUS_LABELS[status]}
      </Text>
    </View>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const { colors } = useTheme();
  const palette =
    status === TaskStatus.COMPLETED
      ? { bg: colors.successBg, border: colors.successBorder, text: colors.successText, dot: colors.success }
      : status === TaskStatus.IN_PROGRESS
        ? { bg: colors.infoBg, border: colors.infoBorder, text: colors.infoText, dot: colors.info }
        : { bg: colors.surfaceSubtle, border: colors.border, text: colors.textMuted, dot: colors.textSubtle };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <View style={[styles.badgeDot, { backgroundColor: palette.dot }]} />
      <Text style={[styles.badgeText, { color: palette.text }]}>
        {TASK_STATUS_LABELS[status]}
      </Text>
    </View>
  );
}

/**
 * Signal-bar priority indicator matching the Web app's Linear-style badge.
 */
export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const { colors } = useTheme();
  const bars =
    priority === TaskPriority.HIGH ? 3 : priority === TaskPriority.MEDIUM ? 2 : 1;
  const activeColor =
    priority === TaskPriority.HIGH
      ? colors.danger
      : priority === TaskPriority.MEDIUM
        ? colors.warning
        : colors.success;
  const textColor =
    priority === TaskPriority.HIGH
      ? colors.dangerText
      : priority === TaskPriority.MEDIUM
        ? colors.warningText
        : colors.successText;

  return (
    <View style={styles.priorityWrap}>
      <View style={styles.priorityBars}>
        <View style={[styles.bar, { height: 5, backgroundColor: bars >= 1 ? activeColor : colors.borderStrong }]} />
        <View style={[styles.bar, { height: 8, backgroundColor: bars >= 2 ? activeColor : colors.borderStrong }]} />
        <View style={[styles.bar, { height: 11, backgroundColor: bars >= 3 ? activeColor : colors.borderStrong }]} />
      </View>
      <Text style={[styles.priorityText, { color: textColor }]}>
        {TASK_PRIORITY_LABELS[priority]}
      </Text>
    </View>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.errorBanner,
        {
          borderColor: colors.dangerBorder,
          backgroundColor: colors.dangerBg,
        },
      ]}
    >
      <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
      <Text style={[styles.errorBannerText, { color: colors.dangerText }]}>
        {message}
      </Text>
      {onRetry && (
        <Pressable onPress={onRetry}>
          <Text style={[styles.errorBannerRetry, { color: colors.dangerText }]}>
            Retry
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.empty,
        {
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
      ]}
    >
      <View
        style={[
          styles.emptyIcon,
          {
            borderColor: colors.border,
            backgroundColor: colors.surfaceSubtle,
          },
        ]}
      >
        <Ionicons name={icon} size={20} color={colors.textMuted} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.emptyDescription, { color: colors.textMuted }]}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          style={{ marginTop: 14, paddingHorizontal: 20 }}
        />
      ) : null}
    </View>
  );
}

export function ScreenLoader() {
  const { colors } = useTheme();
  return (
    <View style={[styles.loader, { backgroundColor: colors.bg }]}>
      <ActivityIndicator size="small" color={colors.brand} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 46,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  field: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    fontSize: typeScale.body,
  },
  textArea: {
    height: 88,
    paddingTop: 11,
    textAlignVertical: 'top',
  },
  fieldHint: {
    fontSize: 13,
    marginTop: 4,
  },
  fieldError: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  priorityWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  priorityBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 11,
  },
  bar: {
    width: 2.5,
    borderRadius: 1,
  },
  priorityText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 17,
  },
  errorBannerRetry: {
    fontSize: 14,
    fontWeight: '600',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
  },
  emptyIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  emptyDescription: {
    fontSize: 15,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
