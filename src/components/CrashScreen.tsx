/**
 * Shown by the root error boundary instead of a blank or red screen.
 */
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './AppText';
import { Sage } from './Sage';
import { brand, fonts } from '../theme';

interface Props {
  error: Error;
  retry: () => void;
}

export default function CrashScreen({ error, retry }: Props) {
  return (
    <View style={s.container}>
      <View style={s.badge}>
        <Sage pose="think" size={140} decorative />
      </View>
      <Text style={s.title}>Something went wrong</Text>
      <Text style={s.body}>Sage tripped over something. Your logged meals are safe. Try again, and if it keeps happening, restart the app.</Text>
      {__DEV__ && <Text style={s.dev} numberOfLines={6}>{error.message}</Text>}
      <TouchableOpacity style={s.button} onPress={retry} accessibilityRole="button">
        <Text style={s.buttonText}>Try again</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: brand.oat, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },
  badge: { width: 170, height: 170, borderRadius: 85, backgroundColor: brand.sun, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  title: { fontFamily: fonts.display, fontSize: 28, color: brand.forest, textAlign: 'center' },
  body: { fontSize: 16, lineHeight: 24, color: brand.forest, textAlign: 'center' },
  dev: { fontSize: 12, color: '#B3261E', textAlign: 'center' },
  button: { marginTop: 8, height: 56, paddingHorizontal: 40, borderRadius: 999, backgroundColor: brand.forest, justifyContent: 'center' },
  buttonText: { color: brand.zest, fontWeight: '700', fontSize: 16 },
});
