/**
 * Voice meal logging: hold a short recording, then Sage transcribes it
 * (Whisper on the server) and estimates the meal like a text scan.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Text } from './AppText';
import { Sage } from './Sage';
import { brand, fonts } from '../theme';

const MAX_SECONDS = 60;
const MIN_SECONDS = 1;

interface Props {
  /** Called with the finished recording's file URI. */
  onRecorded: (uri: string) => void;
  busy: boolean;
  errorText?: string | null;
  coinCost?: number;
}

type Phase = 'idle' | 'recording' | 'denied';

export default function VoiceLogger({ onRecorded, busy, errorText, coinCost }: Props) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<Phase>('idle');
  const [hint, setHint] = useState<string | null>(null);
  const stopping = useRef(false);

  const seconds = Math.floor((state.durationMillis || 0) / 1000);

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      setPhase('idle');
      if (!uri) {
        setHint('Recording failed. Please try again.');
        return;
      }
      if ((state.durationMillis || 0) < MIN_SECONDS * 1000) {
        setHint('That was very short. Hold on and describe your meal.');
        return;
      }
      onRecorded(uri);
    } catch {
      setPhase('idle');
      setHint('Recording failed. Please try again.');
    } finally {
      stopping.current = false;
    }
  };

  // Stop automatically at the time limit.
  useEffect(() => {
    if (phase === 'recording' && seconds >= MAX_SECONDS) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds, phase]);

  // Stop if the screen unmounts mid-recording.
  useEffect(() => () => {
    if (recorder.isRecording) recorder.stop().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = async () => {
    setHint(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setPhase('denied');
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase('recording');
    } catch {
      setHint('Could not start the microphone. Please try again.');
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View style={s.card}>
        <Sage pose="think" size={120} decorative />
        <Text style={s.title}>Voice logging is in the app</Text>
        <Text style={s.body}>Open Dietwise on your phone to log a meal by voice.</Text>
      </View>
    );
  }

  const recording = phase === 'recording';
  const remaining = MAX_SECONDS - seconds;

  return (
    <View style={s.card}>
      <Sage pose={busy ? 'think' : recording ? 'wave' : 'snap'} size={120} decorative />
      <Text style={s.title}>
        {busy ? 'Sage is working it out…' : recording ? `Listening · 0:${String(seconds).padStart(2, '0')}` : 'Tell Sage what you ate'}
      </Text>
      <Text style={s.body}>
        {phase === 'denied'
          ? 'Microphone access is off. Turn it on in Settings to log meals by voice.'
          : recording
            ? remaining <= 10
              ? `${remaining} seconds left`
              : 'Tap stop when you are done.'
            : 'For example: "Two rotis, a bowl of daal and a glass of lassi."'}
      </Text>

      {phase === 'denied' ? (
        <TouchableOpacity style={s.settingsBtn} onPress={() => Linking.openSettings()} accessibilityRole="button">
          <Text style={s.settingsText}>Open Settings</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={[s.mic, recording && s.micRecording, busy && { opacity: 0.6 }]}
          onPress={recording ? stop : start}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Stop recording' : 'Start recording your meal'}
        >
          {busy ? (
            <ActivityIndicator color={brand.forest} />
          ) : (
            <Ionicons name={recording ? 'stop' : 'mic'} size={34} color={brand.forest} />
          )}
        </TouchableOpacity>
      )}

      {!recording && !busy && coinCost ? <Text style={s.cost}>{coinCost} coins per voice log</Text> : null}
      {errorText || hint ? <Text style={s.error}>{errorText || hint}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    marginHorizontal: 20,
    marginTop: 8,
    backgroundColor: brand.zest,
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  title: { fontFamily: fonts.display, fontSize: 22, color: brand.forest, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: brand.forest, textAlign: 'center' },
  mic: {
    marginTop: 8,
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: brand.oat,
    borderWidth: 4,
    borderColor: brand.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micRecording: { backgroundColor: brand.tangerine },
  settingsBtn: { marginTop: 8, height: 48, paddingHorizontal: 20, borderRadius: 999, backgroundColor: brand.forest, justifyContent: 'center' },
  settingsText: { color: brand.oat, fontWeight: '700', fontSize: 15 },
  cost: { fontSize: 13, fontWeight: '600', color: brand.forest },
  error: { fontSize: 14, fontWeight: '600', color: '#B3261E', textAlign: 'center' },
});
