import 'react-native-gesture-handler';
import '../src/i18n';

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, ThemeProvider, useTheme } from '../src/theme';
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

export default function RootLayout() {
  const isAuthLoading = useStore((s) => s.isAuthLoading);

  useEffect(() => {
    initRevenueCat().catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthChange((user) => {
      try {
        const store = useStore.getState();

        if (user) {
          store.setUid(user.uid);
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
    if (!isAuthLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isAuthLoading]);

  if (isAuthLoading) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <StatusBar style="light" />
          <ActivityIndicator size="large" color={colors.primary} />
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
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});