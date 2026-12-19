import { useEffect } from 'react';
import { Tabs, Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { brand, useTheme } from '../../src/theme';
import { restoreReminders } from '../../src/utils/notifications';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  AppState,
} from 'react-native';
import { flushOutbox, setOutboxResultHandler } from '../../src/services/outbox';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../src/store/useStore';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

// ── Floating Forest tab bar with the Zest scan button in the middle ──
type Slot =
  | { kind: 'tab'; route: string; icon: IoniconsName; iconFocused: IoniconsName; label: string }
  | { kind: 'scan'; route: string; label: string }
  | { kind: 'link'; icon: IoniconsName; label: string; onPress: () => void };

function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isPremium = useStore((s) => s.profile.isPremium);

  const slots: Slot[] = [
    { kind: 'tab', route: 'index', icon: 'home-outline', iconFocused: 'home', label: 'Home' },
    { kind: 'tab', route: 'history', icon: 'stats-chart-outline', iconFocused: 'stats-chart', label: 'Progress' },
    { kind: 'scan', route: 'scan', label: 'Scan a meal' },
    { kind: 'link', icon: 'timer-outline', label: 'Fasting', onPress: () => router.push(isPremium ? '/fasting' : '/paywall') },
    { kind: 'tab', route: 'profile', icon: 'person-outline', iconFocused: 'person', label: 'Profile' },
  ];

  const go = (routeName: string) => {
    const route = state.routes.find((r) => r.name === routeName);
    if (!route) return;
    const focused = state.routes[state.index]?.name === routeName;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
  };

  return (
    <View style={[tb.wrap, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={[tb.bar, { backgroundColor: brand.forest }]}>
        {slots.map((slot) => {
          if (slot.kind === 'scan') {
            return (
              <TouchableOpacity
                key="scan"
                onPress={() => go(slot.route)}
                activeOpacity={0.85}
                style={tb.scanBtn}
                accessibilityRole="button"
                accessibilityLabel={slot.label}
              >
                <Ionicons name="scan" size={26} color={brand.forest} />
              </TouchableOpacity>
            );
          }
          if (slot.kind === 'link') {
            return (
              <TouchableOpacity
                key={slot.label}
                onPress={slot.onPress}
                activeOpacity={0.7}
                style={tb.iconBtn}
                accessibilityRole="button"
                accessibilityLabel={slot.label}
              >
                <Ionicons name={slot.icon} size={23} color={brand.mist} />
              </TouchableOpacity>
            );
          }
          const focused = state.routes[state.index]?.name === slot.route;
          return (
            <TouchableOpacity
              key={slot.route}
              onPress={() => go(slot.route)}
              activeOpacity={0.7}
              style={[tb.iconBtn, focused && tb.iconBtnActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={slot.label}
            >
              <Ionicons name={focused ? slot.iconFocused : slot.icon} size={23} color={focused ? brand.zest : brand.mist} />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const tb = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  bar: {
    height: 72,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: brand.forestSoft,
  },
  scanBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: brand.zest,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default function TabLayout() {
  const reminders = useStore((s) => s.reminders);
  // Signed in: make sure the saved reminders exist on this device.
  useEffect(() => {
    restoreReminders(reminders);
  }, [reminders]);

  // Send writes saved while offline: now, when the app comes back, and every 30 s.
  const uid = useStore((s) => s.uid);
  useEffect(() => {
    if (!uid) return;
    setOutboxResultHandler((fn, result) => {
      const profile = (result as { profile?: unknown } | null)?.profile;
      if (fn === 'createMeal' && profile) useStore.getState().applyServerProfile(profile);
    });
    void flushOutbox(uid);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void flushOutbox(uid);
    });
    const timer = setInterval(() => void flushOutbox(uid), 30000);
    return () => {
      sub.remove();
      clearInterval(timer);
      setOutboxResultHandler(null);
    };
  }, [uid]);

  const { t } = useTranslation();
  const isAuthenticated = useStore((s) => s.isAuthenticated);
  const isOnboarded = useStore((s) => s.profile.isOnboarded);

  if (!isAuthenticated) return <Redirect href="/welcome" />;
  if (!isOnboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="scan" options={{ title: t('tabs.camera') }} />
      <Tabs.Screen name="history" options={{ title: t('tabs.history') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
