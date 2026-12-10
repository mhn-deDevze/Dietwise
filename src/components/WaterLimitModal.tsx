import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, shadows } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function WaterLimitModal({ visible, onClose }: Props) {
  const { colors: c } = useTheme();

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={[s.card, { backgroundColor: c.surface }]}>
          
          <View style={s.iconContainer}>
            <View style={[s.iconBox, { backgroundColor: 'rgba(255, 59, 48, 0.1)' }]}>
              <Ionicons name="water" size={36} color="#FF3B30" />
            </View>
            <View style={s.badge}>
              <Ionicons name="warning" size={14} color="#FFF" />
            </View>
          </View>

          <Text style={[s.title, { color: c.textPrimary }]}>Daily Limit Reached</Text>
          
          <Text style={[s.desc, { color: c.textSecondary }]}>
            You've exceeded the healthy trackable limit of 10 Liters/day.
          </Text>
          
          <View style={[s.warningBox, { backgroundColor: c.surfaceElevated }]}>
            <Text style={[s.warningText, { color: c.textSecondary }]}>
              Drinking too much water rapidly can lead to <Text style={{fontWeight: '700', color: c.textPrimary}}>Water Intoxication (Hyponatremia)</Text>. Please stop and seek medical advice if you are excessively thirsty.
            </Text>
          </View>

          <TouchableOpacity style={[s.btn, { backgroundColor: c.textPrimary }]} onPress={onClose} activeOpacity={0.8}>
            <Text style={[s.btnText, { color: c.surface }]}>Understood</Text>
          </TouchableOpacity>

        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    ...shadows.lg,
  },
  iconContainer: {
    position: 'relative',
    marginBottom: 20,
  },
  iconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#FF3B30',
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFF',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  desc: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  warningBox: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
    width: '100%',
  },
  warningText: {
    fontSize: 13,
    lineHeight: 20,
  },
  btn: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  btnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
