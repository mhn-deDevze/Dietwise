import { Redirect } from 'expo-router';
import { useStore } from '../src/store/useStore';

export default function Index() {
  const isAuthenticated = useStore((s) => s.isAuthenticated);
  const isOnboarded = useStore((s) => s.profile.isOnboarded);

  if (!isAuthenticated) {
    return <Redirect href="/welcome" />;
  }

  if (!isOnboarded) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(tabs)" />;
}
