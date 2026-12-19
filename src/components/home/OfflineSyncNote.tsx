/** Shows how many entries are saved on the phone and waiting to sync. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../AppText';
import { brand } from '../../theme';
import { subscribeOutbox } from '../../services/outbox';
import { useStore } from '../../store/useStore';

export default function OfflineSyncNote() {
  const uid = useStore((s) => s.uid);
  const [count, setCount] = useState(0);

  useEffect(() => subscribeOutbox((jobs) => setCount(jobs.filter((j) => j.uid === uid).length)), [uid]);

  if (count === 0) return null;
  return (
    <View style={s.wrap} accessibilityRole="text" accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={16} color={brand.forest} />
      <Text style={s.text}>
        {count === 1 ? '1 entry saved on this phone.' : `${count} entries saved on this phone.`} They'll sync when you're back online.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: brand.sun,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  text: { flex: 1, fontSize: 13, fontWeight: '600', color: brand.forest, lineHeight: 18 },
});
