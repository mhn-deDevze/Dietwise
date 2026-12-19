/**
 * Apple's own Sign in with Apple button (required styling), iOS only.
 * Renders nothing where Apple sign-in is unavailable.
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useRouter } from 'expo-router';
import { isAppleSignInAvailable, signInWithApple } from '../services/auth';
import { useStore } from '../store/useStore';

interface Props {
  mode: 'signIn' | 'signUp';
  onError: (message: string) => void;
}

export default function AppleSignInButton({ mode, onError }: Props) {
  const router = useRouter();
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    isAppleSignInAvailable().then(setAvailable);
  }, []);

  if (!available) return null;

  const onPress = async () => {
    if (busy) return;
    setBusy(true);
    onError('');
    try {
      const user = await signInWithApple();
      if (!user) return; // cancelled
      const store = useStore.getState();
      store.setUid(user.uid);
      store.setAuthenticated(true);
      await store.loadUserData();
      router.replace(useStore.getState().profile.isOnboarded ? '/(tabs)' : '/onboarding');
    } catch (e) {
      console.error('[Apple Sign-In]', e);
      onError('Sign in with Apple failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={
        mode === 'signUp'
          ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP
          : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
      }
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={999}
      style={s.button}
      onPress={onPress}
    />
  );
}

const s = StyleSheet.create({
  button: { width: '100%', height: 52, marginBottom: 12 },
});
