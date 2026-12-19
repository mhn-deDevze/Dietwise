/**
 * One-time consent before the first AI scan: what is sent to OpenAI, and that
 * estimates are not medical advice (App Store 5.1.2, Google Play health policy).
 */
import React from 'react';
import { Linking, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './AppText';
import { Sage } from './Sage';
import { brand, fonts } from '../theme';
import { getPrivacyPolicyUrl } from '../config/legal';

interface Props {
  visible: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

const POINTS: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }[] = [
  { icon: 'cloud-upload-outline', text: 'Your meal photo, description or voice note is sent to OpenAI to estimate calories and nutrients.' },
  { icon: 'medkit-outline', text: 'If you added health conditions to your profile, they are sent too, so suggestions fit you.' },
  { icon: 'shield-checkmark-outline', text: 'OpenAI processes this for Dietwise only. It is not used to advertise to you.' },
  { icon: 'alert-circle-outline', text: 'Estimates can be wrong. Dietwise is not medical advice; ask your doctor about your diet.' },
];

export default function AiConsentSheet({ visible, onAccept, onDecline }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDecline}>
      <View style={s.overlay}>
        <View style={s.sheet} accessibilityViewIsModal>
          <View style={s.head}>
            <Sage pose="snap" size={84} decorative />
            <Text style={s.title}>Before Sage scans</Text>
          </View>
          {POINTS.map((p) => (
            <View key={p.icon} style={s.row}>
              <Ionicons name={p.icon} size={22} color={brand.forest} />
              <Text style={s.rowText}>{p.text}</Text>
            </View>
          ))}
          <TouchableOpacity onPress={() => Linking.openURL(getPrivacyPolicyUrl())} accessibilityRole="link">
            <Text style={s.link}>Read the privacy policy</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.primary} onPress={onAccept} accessibilityRole="button">
            <Text style={s.primaryText}>I agree, start scanning</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.secondary} onPress={onDecline} accessibilityRole="button">
            <Text style={s.secondaryText}>Not now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(14,59,46,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: brand.oat, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 36, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 26, color: brand.forest },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  rowText: { flex: 1, fontSize: 15, lineHeight: 22, color: brand.forest },
  link: { fontSize: 14, fontWeight: '700', color: brand.forest, textDecorationLine: 'underline' },
  primary: { height: 56, borderRadius: 999, backgroundColor: brand.forest, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { color: brand.zest, fontWeight: '700', fontSize: 16 },
  secondary: { height: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: brand.forest, fontWeight: '600', fontSize: 15 },
});
