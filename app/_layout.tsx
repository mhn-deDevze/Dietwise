import 'react-native-gesture-handler';
import '../src/i18n';

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import { brand, ThemeProvider, useTheme } from '../src/theme';
import { Sage } from '../src/components/Sage';
import CrashScreen from '../src/components/CrashScreen';
import { initCrashReporting, reportError, setCrashReportingUser } from '../src/services/crashReporting';

initCrashReporting();
import { useStore } from '../src/store/useStore';
import { onAuthChange } from '../src/services/auth';
import { initRevenueCat, loginRevenueCat, logoutRevenueCat, syncRevenueCatState } from '../src/services/revenuecat';

function InnerLayout() {
  const { colors: c, isDark } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.background },
          animation: 'slide_from_right',
        }}
      />
    </View>
  );
}

/** Expo Router error boundary: any render error below the root shows this instead of a blank screen. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  useEffect(() => {
    reportError(error, { boundary: 'root' });
  }, [error]);
  return <CrashScreen error={error} retry={() => { retry(); }} />;
}

export default function RootLayout() {
  const isAuthLoading = useStore((s) => s.isAuthLoading);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  // Never block the app on fonts: if loading fails, the system font is used.
  const fontsReady = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    initRevenueCat().catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthChange((user) => {
      try {
        const store = useStore.getState();

        if (user) {
          store.setUid(user.uid);
          setCrashReportingUser(user.uid);
          store.setAuthenticated(true);
          loginRevenueCat(user.uid)
            .then(() => syncRevenueCatState(user.uid))
            .catch(() => {});
          // Do not await: Firestore/functions can stall the network and keep
          // isAuthLoading true forever — user would see only the loading/root screen.
          store.loadUserData(user.uid).catch((err) => {
            console.error('Failed to load user data:', err);
          });
        } else {
          logoutRevenueCat().catch(() => {});
          store.clearStore();
          store.setUid(null);
          setCrashReportingUser(null);
          store.setAuthenticated(false);
        }
      } catch (error) {
        console.error('Auth change error:', error);
      } finally {
        useStore.getState().setAuthLoading(false);
      }
    });

    const timeout = setTimeout(() => {
      if (useStore.getState().isAuthLoading) {
        useStore.getState().setAuthLoading(false);
      }
    }, 5000);

    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (!isAuthLoading && fontsReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isAuthLoading, fontsReady]);

  if (isAuthLoading || !fontsReady) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <StatusBar style="light" />
          <View style={styles.loadingBadge}>
            <Sage pose="wave" size={150} />
          </View>
          <ActivityIndicator size="small" color={brand.zest} style={{ marginTop: 28 }} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <InnerLayout />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: brand.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBadge: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: brand.zest,
    alignItems: 'center',
    justifyContent: 'center',
  },
});