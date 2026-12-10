/**
 * Sage, the Dietwise mascot: a sage leaf with round glasses.
 * Flat shapes only; the face stays the same and each pose changes
 * arms, eyes, mouth and props. Matches the design canvas.
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { brand } from '../theme/colors';

export type SagePose = 'wave' | 'cheer' | 'snap' | 'sip' | 'snooze' | 'think';

const INK = brand.forest;
const LABELS: Record<SagePose, string> = {
  wave: 'Sage waving hello',
  cheer: 'Sage cheering',
  snap: 'Sage holding a camera',
  sip: 'Sage holding a water drop',
  snooze: 'Sage asleep',
  think: 'Sage thinking',
};

interface SageProps {
  pose?: SagePose;
  size?: number;
  /** Hide from screen readers when the mascot is decoration next to text that says the same. */
  decorative?: boolean;
}

function Arm({ d }: { d: string }) {
  return <Path d={d} stroke={INK} strokeWidth={8} strokeLinecap="round" fill="none" />;
}

export function Sage({ pose = 'wave', size = 160, decorative = false }: SageProps) {
  const eyesOpen = pose === 'wave' || pose === 'snap' || pose === 'sip' || pose === 'think';
  const smile = pose === 'wave' || pose === 'snap' || pose === 'sip';
  const a11y = decorative
    ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const }
    : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: LABELS[pose] };

  return (
    <View style={{ width: size, height: size }} {...a11y}>
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Ellipse cx={100} cy={188} rx={48} ry={7} fill={INK} opacity={0.12} />

      {pose === 'cheer' && (
        <G>
          <Rect x={30} y={28} width={9} height={9} rx={2} fill={brand.tangerine} transform="rotate(20 34 32)" />
          <Rect x={160} y={40} width={9} height={9} rx={2} fill={brand.sky} transform="rotate(-15 164 44)" />
          <Circle cx={44} cy={62} r={5} fill={brand.zest} />
          <Circle cx={166} cy={72} r={4} fill={brand.lilac} />
          <Rect x={148} y={16} width={8} height={8} rx={2} fill={brand.sun} transform="rotate(35 152 20)" />
        </G>
      )}

      {/* Feet */}
      <Ellipse cx={82} cy={180} rx={13} ry={7} fill={INK} />
      <Ellipse cx={118} cy={180} rx={13} ry={7} fill={INK} />

      {/* Arms behind the body */}
      {pose !== 'cheer' && <Arm d="M46 130 Q32 138 34 152" />}
      {(pose === 'wave' || pose === 'cheer') && (
        <G>
          <Arm d="M154 124 Q174 108 170 84" />
          <Circle cx={170} cy={80} r={8} fill={INK} />
        </G>
      )}
      {pose === 'cheer' && (
        <G>
          <Arm d="M46 124 Q26 108 30 84" />
          <Circle cx={30} cy={80} r={8} fill={INK} />
        </G>
      )}

      {/* Body, belly, sprout */}
      <Path
        d="M100 30 C150 48 170 98 160 140 C152 170 126 182 100 182 C74 182 48 170 40 140 C30 98 50 48 100 30 Z"
        fill={brand.leaf}
      />
      <Ellipse cx={100} cy={146} rx={40} ry={30} fill={brand.leafLight} />
      <Path d="M100 32 Q99 20 106 13" stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path
        d="M105 14 C111 2 128 1 134 7 C126 17 114 19 105 14 Z"
        fill="#1F9E5C"
        stroke={INK}
        strokeWidth={3}
        strokeLinejoin="round"
      />

      {/* Cheeks and glasses */}
      <Ellipse cx={62} cy={114} rx={9} ry={5.5} fill="#FF9E7A" />
      <Ellipse cx={138} cy={114} rx={9} ry={5.5} fill="#FF9E7A" />
      <Circle cx={79} cy={92} r={19} fill="#FFFFFF" stroke={INK} strokeWidth={5} />
      <Circle cx={121} cy={92} r={19} fill="#FFFFFF" stroke={INK} strokeWidth={5} />
      <Path d="M97 90 Q100 85 103 90" stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />

      {/* Eyes */}
      {eyesOpen && (
        <G>
          <Circle cx={82} cy={95} r={6.5} fill={INK} />
          <Circle cx={118} cy={95} r={6.5} fill={INK} />
          <Circle cx={84.5} cy={92.5} r={2.2} fill="#FFFFFF" />
          <Circle cx={120.5} cy={92.5} r={2.2} fill="#FFFFFF" />
        </G>
      )}
      {pose === 'cheer' && (
        <G>
          <Path d="M71 97 Q79 86 87 97" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />
          <Path d="M113 97 Q121 86 129 97" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />
        </G>
      )}
      {pose === 'snooze' && (
        <G>
          <Path d="M71 92 Q79 101 87 92" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />
          <Path d="M113 92 Q121 101 129 92" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />
        </G>
      )}

      {/* Mouth */}
      {smile && <Path d="M89 118 Q100 129 111 118" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />}
      {pose === 'cheer' && (
        <G>
          <Path d="M87 115 Q100 136 113 115 Z" fill={INK} />
          <Path d="M93 125 Q100 132 107 125" fill={brand.tangerine} />
        </G>
      )}
      {(pose === 'snooze' || pose === 'think') && <Ellipse cx={100} cy={121} rx={5} ry={4} fill={INK} />}

      {/* Props */}
      {pose === 'snap' && (
        <G>
          <Arm d="M154 128 Q166 136 160 146" />
          <Rect x={128} y={132} width={46} height={34} rx={8} fill={INK} />
          <Rect x={138} y={126} width={14} height={8} rx={3} fill={INK} />
          <Circle cx={151} cy={149} r={11} fill="#FFFFFF" />
          <Circle cx={151} cy={149} r={6} fill={brand.sky} />
          <Circle cx={167} cy={139} r={2.5} fill={brand.zest} />
        </G>
      )}
      {pose === 'sip' && (
        <G>
          <Arm d="M154 128 Q166 136 160 146" />
          <Path
            d="M156 112 C166 128 174 138 174 150 C174 162 165 170 156 170 C147 170 138 162 138 150 C138 138 146 128 156 112 Z"
            fill={brand.sky}
            stroke={INK}
            strokeWidth={3.5}
          />
          <Ellipse cx={149} cy={148} rx={4} ry={7} fill="#FFFFFF" opacity={0.7} />
        </G>
      )}
      {pose === 'snooze' && (
        <G>
          <Arm d="M154 130 Q166 138 162 152" />
          <SvgText x={146} y={50} fontWeight="800" fontSize={22} fill={brand.lilac}>z</SvgText>
          <SvgText x={162} y={34} fontWeight="800" fontSize={16} fill={brand.lilac}>z</SvgText>
          <SvgText x={174} y={22} fontWeight="800" fontSize={12} fill={brand.lilac}>z</SvgText>
        </G>
      )}
      {pose === 'think' && (
        <G>
          <Arm d="M156 134 Q150 122 124 124" />
          <Circle cx={121} cy={124} r={7} fill={INK} />
          <Circle cx={166} cy={56} r={16} fill="#FFFFFF" stroke={INK} strokeWidth={3.5} />
          <Circle cx={148} cy={76} r={4} fill="#FFFFFF" stroke={INK} strokeWidth={3} />
          <SvgText x={166} y={63} textAnchor="middle" fontWeight="800" fontSize={20} fill={INK}>?</SvgText>
        </G>
      )}
    </Svg>
    </View>
  );
}

export default Sage;
