import { Tabs, Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../src/theme';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../src/store/useStore';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

// ── Fully custom tab bar (avoids all default label/icon rendering) ──
function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const tabs: { route: string; icon: IoniconsName; iconFocused: IoniconsName; label: string }[] = [
    { route: 'index', icon: 'home-outline', iconFocused: 'home', label: 'Home' },
    { route: 'scan', icon: 'add-circle-outline', iconFocused: 'add-circle', label: 'Scan' },
    { route: 'history', icon: 'time-outline', iconFocused: 'time', label: 'History' },
    { route: 'profile', icon: 'person-outline', iconFocused: 'person', label: 'Profile' },
  ];

  return (
    <View style={[tb.bar, { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const tab = tabs[index];
        if (!tab) return null;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        if (focused) {
          return (
            <TouchableOpacity key={route.key} onPress={onPress} activeOpacity={0.85} style={[tb.pill, { backgroundColor: colors.navPill }]}>
              <Ionicons name={tab.iconFocused} size={20} color={colors.navPillText} />
              <Text style={[tb.pillLabel, { color: colors.navPillText }]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity key={route.key} onPress={onPress} activeOpacity={0.6} style={tb.inactiveBtn}>
            <Ionicons name={tab.icon} size={24} color={colors.textMuted} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const tb = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 10,
    paddingBottom: 10,
    boxShadow: '0px -2px 10px rgba(0, 0, 0, 0.06)',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
  },
  pillLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  inactiveBtn: {
    padding: 10,
  },
});

export default function TabLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const isAuthenticated = useStore((s) => s.isAuthenticated);
  const isOnboarded = useStore((s) => s.profile.isOnboarded);

  if (!isAuthenticated) return <Redirect href="/login" />;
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
