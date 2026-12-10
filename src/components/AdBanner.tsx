import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Image,
} from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { typography, spacing, shadows, useTheme } from '../theme';

export default function AdBanner() {
  const { colors: c } = useTheme();
  const router = useRouter();

  const handlePress = () => {
    // In a real ad, this would go to a sponsored link
    // Here we'll just go to the paywall to encourage upgrading
    router.push('/paywall');
  };

  const ds = StyleSheet.create({
    container: {
      marginVertical: spacing.xl,
      marginHorizontal: spacing.sm,
      backgroundColor: c.surface,
      borderRadius: spacing.cardRadius,
      overflow: 'hidden',
      ...shadows.sm,
      borderWidth: 1,
      borderColor: c.border,
    },
    adLabelWrapper: {
      position: 'absolute',
      top: 8,
      left: 8,
      backgroundColor: 'rgba(0,0,0,0.6)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      zIndex: 10,
    },
    adLabel: {
      ...typography.caption,
      color: '#FFF',
      fontSize: 10,
      fontWeight: 'bold',
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.base,
      gap: spacing.md,
    },
    iconPlaceholder: {
      width: 50,
      height: 50,
      borderRadius: 12,
      backgroundColor: c.primary + '20',
      alignItems: 'center',
      justifyContent: 'center',
    },
    textContainer: {
      flex: 1,
    },
    title: {
      ...typography.body,
      color: c.textPrimary,
      fontWeight: 'bold',
      marginBottom: 2,
    },
    subtitle: {
      ...typography.caption,
      color: c.textSecondary,
    },
    removeAdButton: {
      padding: 6,
    },
    removeAdText: {
      ...typography.caption,
      color: c.textMuted,
      textDecorationLine: 'underline',
      textAlign: 'center',
      marginBottom: spacing.sm,
    }
  });

  return (
    <View style={ds.container}>
      <View style={ds.adLabelWrapper}>
        <Text style={ds.adLabel}>AD</Text>
      </View>
      <TouchableOpacity activeOpacity={0.8} onPress={handlePress} style={ds.content}>
        <View style={ds.iconPlaceholder}>
          <Ionicons name="fitness-outline" size={24} color={c.primary} />
        </View>
        <View style={ds.textContainer}>
          <Text style={ds.title}>Get 50% Off Premium</Text>
          <Text style={ds.subtitle}>Unlock unlimited scanning, zero ads, and priority processing today!</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
      </TouchableOpacity>
      <TouchableOpacity style={ds.removeAdButton} onPress={() => router.push('/paywall')}>
        <Text style={ds.removeAdText}>Remove Ads</Text>
      </TouchableOpacity>
    </View>
  );
}
