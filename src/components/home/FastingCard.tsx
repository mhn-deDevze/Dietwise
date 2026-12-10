import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../AppText';
import { brand, fonts } from '../../theme';
import { useStore } from '../../store/useStore';

function hm(ms: number) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return { clock: `${h}:${String(m).padStart(2, '0')}`, words: h > 0 ? `${h} h ${m} m` : `${m} m` };
}

export default function FastingCard() {
  const router = useRouter();
  const isPremium = useStore((s) => s.profile.isPremium);
  const fasting = useStore((s) => s.fastingState);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!fasting.isFasting) return;
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, [fasting.isFasting]);

  const goalMs = fasting.goalHours * 3600000;
  const elapsed = fasting.isFasting && fasting.startTime ? now - new Date(fasting.startTime).getTime() : 0;
  const pct = goalMs > 0 ? Math.min(elapsed / goalMs, 1) : 0;
  const plan = `${fasting.goalHours}:${24 - fasting.goalHours}`;

  return (
    <TouchableOpacity
      style={s.card}
      activeOpacity={0.85}
      onPress={() => router.push(isPremium ? '/fasting' : '/paywall')}
      accessibilityRole="button"
      accessibilityLabel={isPremium ? 'Fasting timer, open fasting' : 'Fasting, upgrade to unlock'}
    >
      <View style={s.head}>
        <Text style={s.title}>Fasting</Text>
        {isPremium ? (
          <View style={s.badge}><Text style={s.badgeText}>{plan}</Text></View>
        ) : (
          <Ionicons name="lock-closed" size={16} color={brand.forest} />
        )}
      </View>
      {fasting.isFasting ? (
        <View style={{ gap: 6 }}>
          <Text style={s.value}>{hm(elapsed).clock}</Text>
          <Text style={s.sub}>{pct >= 1 ? 'Goal reached' : `${hm(goalMs - elapsed).words} to go`}</Text>
          <View style={s.track}><View style={[s.fill, { width: `${pct * 100}%` }]} /></View>
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          <Text style={s.value}>{isPremium ? 'Ready' : 'Premium'}</Text>
          <Text style={s.sub}>{isPremium ? 'Tap to start a fast' : 'Unlock the fasting timer'}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  card: { flex: 1, height: 156, backgroundColor: brand.lilac, borderRadius: 28, padding: 16, justifyContent: 'space-between' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: brand.forest },
  badge: { backgroundColor: brand.forest, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: brand.oat, fontSize: 12, fontWeight: '700' },
  value: { fontFamily: fonts.display, fontSize: 28, color: brand.forest },
  sub: { fontSize: 13, fontWeight: '600', color: brand.forest },
  track: { height: 8, borderRadius: 999, backgroundColor: '#8B6BEB', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 999, backgroundColor: brand.forest },
});
