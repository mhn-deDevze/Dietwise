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
  logIn,
  resetPassword,
  AuthError,
  useGoogleAuth,
  isGoogleSignInConfigured,
  firebaseLoginWithGoogleIdToken,
} from '../src/services/auth';
import { sanitizeEmail } from '../src/utils/sanitize';
import { isValidEmail } from '../src/utils/validation';

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const { request: googleRequest, response: googleResponse, promptAsync: googlePromptAsync } = useGoogleAuth();

  const getAuthErrorMessage = (type: string): string => {
    switch (type) {
      case 'INVALID_EMAIL':
        return t('auth.errorInvalidEmail');
      case 'WRONG_PASSWORD':
        return t('auth.errorWrongPassword');
      case 'USER_NOT_FOUND':
        return t('auth.errorUserNotFound');
      case 'TOO_MANY_REQUESTS':
        return t('auth.errorTooManyRequests');
      case 'NETWORK_ERROR':
        return t('auth.errorNetwork');
      default:
        return t('common.error');
    }
  };

  const handleLogin = async () => {
    const safeEmail = sanitizeEmail(email);
    const safePassword = password;

    if (!safeEmail || !safePassword.trim()) {
      setError(t('auth.errorFillFields'));
      return;
    }
    if (!isValidEmail(safeEmail)) {
      setError(t('auth.errorInvalidEmail'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const user = await logIn(safeEmail, safePassword);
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
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const safeEmail = sanitizeEmail(email);
    if (!safeEmail) {
      setError(t('auth.errorEnterEmail'));
      return;
    }
    try {
      await resetPassword(safeEmail);
      Alert.alert(
        t('auth.passwordResetSent'),
        t('auth.passwordResetDesc')
      );
    } catch (e) {
      if (e instanceof AuthError) {
        setError(getAuthErrorMessage(e.type));
      }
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

  const handleGoogleLogin = async () => {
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
      console.error('[Google Sign-In] Error showing prompt:', e);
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
            <Text style={styles.title}>{t('auth.login')}</Text>
            <Text style={styles.subtitle}>Welcome back. Sage saved your spot.</Text>
          </View>

          {/* Error */}
          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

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
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoComplete="password"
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

          {/* Forgot password */}
          <TouchableOpacity style={styles.forgotButton} onPress={handleForgotPassword}>
            <Text style={styles.forgotText}>{t('auth.forgotPassword')}</Text>
          </TouchableOpacity>

          {/* Login button */}
          <Button
            title={t('auth.login')}
            onPress={handleLogin}
            loading={loading}
            size="lg"
            icon="log-in-outline"
          />

          {(Platform.OS === 'ios' || isGoogleSignInConfigured()) && (
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>{t('auth.orContinueWith')}</Text>
            <View style={styles.dividerLine} />
          </View>
          )}

          <AppleSignInButton mode="signIn" onError={setError} />
          {isGoogleSignInConfigured() && (
          <>
          <Button
            title={t('auth.google')}
            onPress={handleGoogleLogin}
            loading={googleLoading}
            variant="outline"
            size="lg"
            icon="logo-google"
          />
          </>
          )}

          {/* Sign up link */}
          <View style={styles.signupRow}>
            <Text style={styles.signupText}>{t('auth.noAccount')} </Text>
            <TouchableOpacity onPress={() => router.push('/signup')}>
              <Text style={styles.signupLink}>{t('auth.signUp')}</Text>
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
    marginBottom: spacing.lg,
  },

  // Header
  header: {
    alignItems: 'center',
    marginBottom: spacing['2xl'],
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
    marginBottom: spacing.base,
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

  // Forgot
  forgotButton: {
    alignSelf: 'flex-end',
    marginBottom: spacing.xl,
  },
  forgotText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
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

  // Signup
  signupRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  signupText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  signupLink: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '700',
  },
});
