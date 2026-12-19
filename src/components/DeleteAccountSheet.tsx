/**
 * Two-step account deletion (App Store 5.1.1(v), Google Play policy).
 * Explains what is deleted and that store subscriptions must be cancelled separately.
 */
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './AppText';
import { Sage } from './Sage';
import { brand, fonts } from '../theme';

const MANAGE_SUBSCRIPTIONS_URL = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions',
  default: 'https://apps.apple.com/account/subscriptions',
});

interface Props {
  visible: boolean;
  isPremium: boolean;
  onCancel: () => void;
  /** Performs the deletion; rejects with a message to show on failure. */
  onConfirm: () => Promise<void>;
}

export default function DeleteAccountSheet({ visible, isPremium, onCancel, onConfirm }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Could not delete your account. Please try again.');
      setBusy(false);
    }
  };

  const close = () => {
    if (busy) return;
    setError(null);
    onCancel();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={s.overlay}>
        <View style={s.card} accessibilityViewIsModal>
          <Sage pose="think" size={96} decorative />
          <Text style={s.title}>Delete your account?</Text>
          <Text style={s.body}>
            This permanently deletes your profile, meals, water, weight and fasting logs, coins and streak. It cannot be undone.
          </Text>
          {isPremium && (
            <View style={s.notice}>
              <Text style={s.noticeText}>
                Deleting your account does not cancel your Premium subscription. Cancel it in your store account first so you are not charged again.
              </Text>
              <TouchableOpacity onPress={() => Linking.openURL(MANAGE_SUBSCRIPTIONS_URL)} accessibilityRole="link">
                <Text style={s.link}>Manage subscriptions</Text>
              </TouchableOpacity>
            </View>
          )}
          {error && <Text style={s.error}>{error}</Text>}
          <TouchableOpacity
            style={[s.danger, busy && { opacity: 0.7 }]}
            onPress={confirm}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Delete my account permanently"
          >
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.dangerText}>Delete permanently</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={s.cancel} onPress={close} disabled={busy} accessibilityRole="button">
            <Text style={s.cancelText}>Keep my account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(14,59,46,0.55)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: brand.oat, borderRadius: 28, padding: 24, alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 24, color: brand.forest, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: brand.forest, textAlign: 'center' },
  notice: { backgroundColor: brand.sun, borderRadius: 16, padding: 14, gap: 6, alignSelf: 'stretch' },
  noticeText: { fontSize: 14, lineHeight: 20, color: brand.forest },
  link: { fontSize: 14, fontWeight: '700', color: brand.forest, textDecorationLine: 'underline' },
  error: { fontSize: 14, fontWeight: '600', color: '#B3261E', textAlign: 'center' },
  danger: { alignSelf: 'stretch', height: 54, borderRadius: 999, backgroundColor: '#B3261E', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  dangerText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  cancel: { alignSelf: 'stretch', height: 50, borderRadius: 999, borderWidth: 2, borderColor: brand.forest, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: brand.forest, fontWeight: '700', fontSize: 15 },
});
