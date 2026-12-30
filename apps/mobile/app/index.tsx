import { Redirect } from 'expo-router';
import { ScreenLoader } from '@/components/ui';
import { useAuth } from '@/providers/auth-provider';

export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <ScreenLoader />;
  return (
    <Redirect href={isAuthenticated ? '/(tabs)/dashboard' : '/(auth)/login'} />
  );
}
