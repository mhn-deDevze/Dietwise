import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { Text, TextInput } from '../src/components/AppText';
import { Sage } from '../src/components/Sage';
import AppleSignInButton from '../src/components/AppleSignInButton';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { safeGoBack } from '../src/utils/navigation';
import { colors, typography, spacing, shadows, brand } from '../src/theme';
import { Button } from '../src/components';
import { useStore } from '../src/store/useStore';
import {
  signUp,
  AuthError,
  useGoogleAuth,
  isGoogleSignInConfigured,
  firebaseLoginWithGoogleIdToken,
} from '../src/services/auth';
import { sanitizeText, sanitizeEmail } from '../src/utils/sanitize';
import { isValidDisplayName, isValidEmail, validatePassword } from '../src/utils/validation';

export default function SignUpScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const { request: googleRequest, response: googleResponse, promptAsync: googlePromptAsync } = useGoogleAuth();

  const getAuthErrorMessage = (type: string): string => {
    switch (type) {
      case 'INVALID_EMAIL':
        return t('auth.errorInvalidEmail');
      case 'INVALID_NAME':
        return t('auth.errorFillFields');
      case 'EMAIL_IN_USE':
        return t('auth.errorEmailInUse');
      case 'WEAK_PASSWORD':
        return t('auth.errorWeakPassword');
      case 'TOO_MANY_REQUESTS':
        return t('auth.errorTooManyRequests');
      case 'NETWORK_ERROR':
        return t('auth.errorNetwork');
      default:
        return t('common.error');
    }
  };

  const handleSignUp = async () => {
    const safeName = sanitizeText(name);
    const safeEmail = sanitizeEmail(email);
    const safePassword = password;

    if (!safeName || !safeEmail || !safePassword.trim()) {
      setError(t('auth.errorFillFields'));
      return;
    }
    if (!isValidDisplayName(safeName)) {
      setError(t('auth.errorFillFields'));
      return;
    }
    if (!isValidEmail(safeEmail)) {
      setError(t('auth.errorInvalidEmail'));
      return;
    }
    if (safePassword !== confirmPassword) {
      setError(t('auth.errorPasswordMismatch'));
      return;
    }
    if (!validatePassword(safePassword).ok) {
      setError(t('auth.errorWeakPassword'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const session = await signUp(safeEmail, safePassword, safeName);
      useStore.getState().setUid(session.uid);
      useStore.getState().setAuthenticated(true);
      router.replace('/onboarding');
    } catch (e) {
      if (e instanceof AuthError) {
        setError(getAuthErrorMessage(e.type));
      } else {
        setError(t('common.error'));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!googleResponse) return;

    if (googleResponse.type === 'error') {
      setError(googleResponse.error?.message || t('common.error'));
      return;
    }

    if (googleResponse.type === 'success') {
      const idToken = googleResponse.authentication?.idToken || googleResponse.params?.id_token;
      if (!idToken) {
        setError(t('common.error'));
        return;
      }
      (async () => {
        setGoogleLoading(true);
        setError('');
        try {
          const user = await firebaseLoginWithGoogleIdToken(idToken);
          const store = useStore.getState();
          store.setUid(user.uid);
          store.setAuthenticated(true);
          await store.loadUserData();
          if (useStore.getState().profile.isOnboarded) {
            router.replace('/(tabs)');
          } else {
            router.replace('/onboarding');
          }
        } catch (e) {
          if (e instanceof AuthError) {
            setError(getAuthErrorMessage(e.type));
          } else {
            setError(t('common.error'));
          }
        } finally {
          setGoogleLoading(false);
        }
      })();
    }
  }, [googleResponse]);

  const handleGoogleSignUp = async () => {
    if (!googleRequest) {
      Alert.alert(
        t('common.error'),
        'Google Sign-In is not configured. Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, and EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID in your .env file.'
      );
      return;
    }
    try {
      await googlePromptAsync();
    } catch (e) {
      setError(t('common.error'));
      console.error('[Google Sign-Up] Error showing prompt:', e);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back button */}
          <TouchableOpacity style={styles.backButton} onPress={() => safeGoBack(router, '/')}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Sage pose="wave" size={88} decorative />
            </View>
            <Text style={styles.title}>{t('auth.signUp')}</Text>
            <Text style={styles.subtitle}>Start your nutrition journey</Text>
          </View>

          {/* Error */}
          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Name Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>{t('profile.name')}</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="person-outline" size={18} color={colors.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Your name"
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
                autoComplete="name"
                maxLength={80}
              />
            </View>
          </View>

          {/* Email Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>{t('auth.email')}</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="mail-outline" size={18} color={colors.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                maxLength={254}
              />
            </View>
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>{t('auth.password')}</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Min. 8 characters with letters & numbers"
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                maxLength={128}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Confirm Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>{t('auth.confirmPassword')}</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Repeat password"
                placeholderTextColor={colors.textMuted}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPassword}
                maxLength={128}
              />
            </View>
          </View>

          <View style={{ height: spacing.xl }} />

          {/* Sign Up button */}
          <Button
            title={t('auth.signUp')}
            onPress={handleSignUp}
            loading={loading}
            size="lg"
            icon="person-add-outline"
          />

          {(Platform.OS === 'ios' || isGoogleSignInConfigured()) && (
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>{t('auth.orContinueWith')}</Text>
            <View style={styles.dividerLine} />
          </View>
          )}

          <AppleSignInButton mode="signUp" onError={setError} />
          {isGoogleSignInConfigured() && (
          <>
          <Button
            title={t('auth.google')}
            onPress={handleGoogleSignUp}
            loading={googleLoading}
            variant="outline"
            size="lg"
            icon="logo-google"
          />
          </>
          )}

          {/* Login link */}
          <View style={styles.loginRow}>
            <Text style={styles.loginText}>{t('auth.hasAccount')} </Text>
            <TouchableOpacity onPress={() => router.push('/login')}>
              <Text style={styles.loginLink}>{t('auth.login')}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.screenHorizontal,
    paddingBottom: spacing['3xl'],
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },

  // Header
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoContainer: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: brand.zest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    ...typography.heading1,
    color: colors.textPrimary,
    marginBottom: 6,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },

  // Error
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.error + '15',
    borderRadius: 10,
    padding: 12,
    marginBottom: spacing.base,
  },
  errorText: {
    ...typography.bodySmall,
    color: colors.error,
    flex: 1,
  },

  // Input
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    ...typography.label,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    padding: 0,
  },

  // Divider
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xl,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    ...typography.caption,
    color: colors.textMuted,
  },

  // Login link
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  loginText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  loginLink: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '700',
  },
});
