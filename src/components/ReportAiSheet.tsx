/**
 * In-app report for an AI result (Google Play AI-generated content policy:
 * users must be able to flag content without leaving the app).
 */
import React, { useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from './AppText';
import { brand, fonts } from '../theme';
import { reportAiResultOnServer, type AiReportReason } from '../services/db';

const REASONS: { key: AiReportReason; label: string }[] = [
  { key: 'wrong_food', label: 'Wrong food' },
  { key: 'wrong_amount', label: 'Wrong amount or calories' },
  { key: 'offensive', label: 'Offensive or inappropriate' },
  { key: 'other', label: 'Something else' },
];

interface Props {
  visible: boolean;
  foods: { name: string; calories: number }[];
  onClose: () => void;
}

export default function ReportAiSheet({ visible, foods, onClose }: Props) {
  const [reason, setReason] = useState<AiReportReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setReason(null);
    setNote('');
    setDone(false);
    setError(null);
  };

  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const send = async () => {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await reportAiResultOnServer({ reason, note: note.trim() || undefined, foods });
      setDone(true);
    } catch {
      setError('Could not send your report. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={s.overlay}>
        <View style={s.card} accessibilityViewIsModal>
          {done ? (
            <>
              <Text style={s.title}>Thanks for telling us</Text>
              <Text style={s.body}>We review reports to improve results. You can still edit the items before saving.</Text>
              <TouchableOpacity style={s.primary} onPress={close} accessibilityRole="button">
                <Text style={s.primaryText}>Done</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={s.title}>Report this result</Text>
              <Text style={s.body}>What's wrong with this AI estimate?</Text>
              {REASONS.map((r) => (
                <TouchableOpacity
                  key={r.key}
                  style={[s.option, reason === r.key && s.optionActive]}
                  onPress={() => setReason(r.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: reason === r.key }}
                >
                  <Text style={[s.optionText, reason === r.key && s.optionTextActive]}>{r.label}</Text>
                </TouchableOpacity>
              ))}
              <TextInput
                style={s.input}
                value={note}
                onChangeText={setNote}
                placeholder="Add details (optional)"
                placeholderTextColor="rgba(14,59,46,0.5)"
                maxLength={500}
                multiline
              />
              {error && <Text style={s.error}>{error}</Text>}
              <TouchableOpacity
                style={[s.primary, !reason && s.primaryDisabled]}
                onPress={() => void send()}
                disabled={!reason || busy}
                accessibilityRole="button"
              >
                {busy ? <ActivityIndicator color={brand.zest} /> : <Text style={s.primaryText}>Send report</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={s.cancel} onPress={close} accessibilityRole="button">
                <Text style={s.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(14,59,46,0.55)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: brand.oat, borderRadius: 28, padding: 24, gap: 10 },
  title: { fontFamily: fonts.display, fontSize: 24, color: brand.forest, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: brand.forest, textAlign: 'center', marginBottom: 4 },
  option: { borderRadius: 16, borderWidth: 2, borderColor: 'rgba(14,59,46,0.15)', paddingVertical: 12, paddingHorizontal: 16 },
  optionActive: { borderColor: brand.forest, backgroundColor: brand.zest },
  optionText: { fontSize: 15, fontWeight: '600', color: brand.forest },
  optionTextActive: { fontWeight: '700' },
  input: { minHeight: 64, borderRadius: 16, backgroundColor: '#FFFFFF', padding: 12, fontSize: 15, color: brand.forest, textAlignVertical: 'top' },
  error: { fontSize: 14, fontWeight: '600', color: '#B3261E', textAlign: 'center' },
  primary: { height: 54, borderRadius: 999, backgroundColor: brand.forest, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryDisabled: { opacity: 0.4 },
  primaryText: { color: brand.zest, fontWeight: '700', fontSize: 16 },
  cancel: { height: 50, borderRadius: 999, borderWidth: 2, borderColor: brand.forest, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: brand.forest, fontWeight: '700', fontSize: 15 },
});
