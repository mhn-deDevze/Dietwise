import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { useTheme, shadows } from '../theme';
import { useStore } from '../store/useStore';

const RING_SIZE = 110;
const STROKE_WIDTH = 10;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = RADIUS * 2 * Math.PI;

export default function FastingTimer() {
  const { colors: c } = useTheme();
  const profile = useStore((s) => s.profile);
  const { isFasting, startTime, goalHours } = useStore((s) => s.fastingState);
  const startFast = useStore((s) => s.startFast);
  const endFast = useStore((s) => s.endFast);

  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isFasting && startTime) {
      const update = () => {
        setElapsedMs(Math.max(0, new Date().getTime() - new Date(startTime).getTime()));
      };
      update();
      interval = setInterval(update, 60000);
    } else {
      setElapsedMs(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isFasting, startTime]);

  if (!profile.isPremium) {
    return (
      <View style={[s.card, { backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', gap: 8 }]}>
        <View style={s.header}>
          <Text style={[s.title, { color: c.textPrimary, flex: 1 }]} numberOfLines={1}>Intermittent Fasting</Text>
        </View>
        <Ionicons name="lock-closed" size={32} color={c.textMuted} style={{ marginTop: 12 }} />
        <Text style={{ fontSize: 13, fontWeight: '600', color: c.textMuted, marginTop: 4 }}>Premium Feature</Text>
        <View style={{ height: 16 }} />
      </View>
    );
  }

  const totalGoalMs = goalHours * 60 * 60 * 1000;
  const progress = isFasting ? Math.min(elapsedMs / totalGoalMs, 1) : 0;
  const offset = CIRCUMFERENCE - progress * CIRCUMFERENCE;

  const elapsedHours = Math.floor(elapsedMs / (1000 * 60 * 60));
  const elapsedString = isFasting ? `${elapsedHours}h Fast` : '0h Fast';

  // Purple per user request
  const ringColor = '#A98BFF';

  return (
    <View style={[s.card, { backgroundColor: c.surface }]}>
      <View style={s.header}>
        <Text style={[s.title, { color: c.textPrimary, flex: 1 }]} numberOfLines={1}>Intermittent Fasting</Text>
        <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
      </View>

      <View style={s.contentRow}>
         <View style={s.ringWrapper}>
           <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
             <Circle
               cx={RING_SIZE / 2}
               cy={RING_SIZE / 2}
               r={RADIUS}
               stroke={c.border}
               strokeWidth={STROKE_WIDTH}
               fill="none"
             />
             {isFasting && (
               <Circle
                 cx={RING_SIZE / 2}
                 cy={RING_SIZE / 2}
                 r={RADIUS}
                 stroke={ringColor}
                 strokeWidth={STROKE_WIDTH}
                 fill="none"
                 strokeDasharray={CIRCUMFERENCE}
                 strokeDashoffset={offset}
                 strokeLinecap="round"
                transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
               />
             )}
           </Svg>
           <View style={s.ringInnerContent}>
             <Text style={[s.amountText, { color: c.textPrimary }]}>{elapsedHours}h {Math.floor((elapsedMs % (1000 * 60 * 60)) / (1000 * 60))}m</Text>
           </View>
         </View>
         
         <View style={s.textWrapper}>
           <Text style={[s.statusBannerText, { color: c.textPrimary }]}>{elapsedString}</Text>
           <TouchableOpacity 
             style={[s.quickActionBtn, { backgroundColor: c.textPrimary }]} 
             onPress={() => isFasting ? endFast() : startFast(goalHours)}
             activeOpacity={0.8}
           >
             <Text style={s.quickActionText}>{isFasting ? 'End Fast Early' : 'Start Fast'}</Text>
           </TouchableOpacity>
         </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 24,
    padding: 16,
    ...shadows.md,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  contentRow: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 12,
  },
  ringWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  ringInnerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  textWrapper: {
    width: '100%',
    alignItems: 'center',
  },
  statusBannerText: {
    fontSize: 16,
    fontWeight: '700',
  },
  quickActionBtn: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: 'center',
    width: '100%',
  },
  quickActionText: {
    fontWeight: '700',
    fontSize: 13,
    color: '#fff',
  },
});
