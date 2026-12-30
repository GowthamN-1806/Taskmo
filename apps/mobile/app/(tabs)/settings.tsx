import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button, ErrorBanner, TextField } from '@/components/ui';
import { API_BASE_URL, ApiClientError } from '@/lib/api/client';
import { usersApi } from '@/lib/api/users.api';
import { formatDate, getInitials } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';
import { radius } from '@/theme/colors';

export default function SettingsScreen() {
  const { user, updateUser, logout } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [error, setError] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: queryKeys.profile,
    queryFn: () => usersApi.getMe(),
  });

  useEffect(() => {
    if (profileQuery.data) {
      setFullName(profileQuery.data.fullName);
    }
  }, [profileQuery.data]);

  const updateMutation = useMutation({
    mutationFn: (name: string) => usersApi.updateMe({ fullName: name }),
    onSuccess: (updated) => {
      updateUser(updated);
      setFullName(updated.fullName);
      setError(null);
      Alert.alert('Success', 'Profile updated');
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update profile');
    },
  });

  const handleSave = () => {
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError('Full name must be at least 2 characters');
      return;
    }
    setError(null);
    updateMutation.mutate(trimmed);
  };

  const profile = profileQuery.data ?? user;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
    >
      {/* Profile Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.profileHead, { borderBottomColor: colors.borderSubtle }]}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: colors.brandSoft, borderColor: colors.brandBorder },
            ]}
          >
            <Text style={[styles.avatarText, { color: colors.brand }]}>
              {getInitials(profile?.fullName ?? 'U')}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
              {profile?.fullName}
            </Text>
            <Text style={[styles.profileMeta, { color: colors.textMuted }]} numberOfLines={1}>
              {profile?.email}
            </Text>
          </View>
        </View>

        {error ? <ErrorBanner message={error} /> : null}

        <TextField
          label="Full name"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
        />

        <TextField
          label="Email address"
          value={profile?.email ?? ''}
          editable={false}
          hint="Read-only account identifier."
        />

        {profile?.createdAt ? (
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            Member since {formatDate(profile.createdAt)}
          </Text>
        ) : null}

        <Button
          label="Save profile"
          onPress={handleSave}
          loading={updateMutation.isPending}
          style={{ marginTop: 8 }}
        />
      </View>

      {/* Theme Selector */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.title, { color: colors.text }]}>Appearance</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Choose Light or Dark theme.
        </Text>
        <View style={styles.themeRow}>
          <Pressable
            onPress={() => setMode('light')}
            style={[
              styles.themeCard,
              {
                backgroundColor: colors.bg,
                borderColor: mode === 'light' ? colors.brand : colors.border,
              },
            ]}
          >
            <Ionicons
              name="sunny-outline"
              size={18}
              color={mode === 'light' ? colors.brand : colors.textMuted}
            />
            <Text
              style={[
                styles.themeLabel,
                { color: mode === 'light' ? colors.text : colors.textMuted },
              ]}
            >
              Light
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setMode('dark')}
            style={[
              styles.themeCard,
              {
                backgroundColor: colors.bg,
                borderColor: mode === 'dark' ? colors.brand : colors.border,
              },
            ]}
          >
            <Ionicons
              name="moon-outline"
              size={18}
              color={mode === 'dark' ? colors.brand : colors.textMuted}
            />
            <Text
              style={[
                styles.themeLabel,
                { color: mode === 'dark' ? colors.text : colors.textMuted },
              ]}
            >
              Dark
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Connection */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.title, { color: colors.text }]}>Backend Connection</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Configured via EXPO_PUBLIC_API_URL
        </Text>
        <Text
          style={[
            styles.mono,
            { color: colors.text, backgroundColor: colors.surfaceSubtle },
          ]}
        >
          {API_BASE_URL}
        </Text>
      </View>

      {/* Session */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.title, { color: colors.text }]}>Session</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Revoke your refresh token and clear SecureStore on this device.
        </Text>
        <Button
          label="Sign out"
          variant="danger"
          onPress={() =>
            Alert.alert('Sign out?', 'You will need to sign in again.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Sign out', style: 'destructive', onPress: () => void logout() },
            ])
          }
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 16,
  },
  profileHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '700' },
  profileName: { fontSize: 16, fontWeight: '700' },
  profileMeta: { fontSize: 14, marginTop: 1 },
  title: { fontSize: 15, fontWeight: '700' },
  subtitle: { fontSize: 14, marginTop: 2, marginBottom: 14 },
  meta: { fontSize: 14, marginBottom: 4 },
  themeRow: { flexDirection: 'row', gap: 10 },
  themeCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderWidth: 1.5,
    borderRadius: radius.md,
  },
  themeLabel: { fontSize: 15, fontWeight: '600' },
  mono: {
    fontSize: 14,
    borderRadius: radius.sm,
    padding: 10,
    overflow: 'hidden',
  },
});
