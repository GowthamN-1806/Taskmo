import { Redirect, Stack } from 'expo-router';
import { ScreenLoader } from '@/components/ui';
import { useAuth } from '@/providers/auth-provider';
import { colors } from '@/theme/colors';

export default function AuthLayout() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <ScreenLoader />;
  if (isAuthenticated) return <Redirect href="/(tabs)/dashboard" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}
