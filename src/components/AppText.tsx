/**
 * Drop-in replacements for React Native's Text and TextInput that apply the
 * Dietwise fonts. Custom fonts carry their weight in the family name, so the
 * style's fontWeight picks the family; large bold text gets the display face.
 */
import React, { createContext, forwardRef, useContext } from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { fontForWeight } from '../theme/typography';

const DISPLAY_MIN_SIZE = 22;
const InsideText = createContext(false);

function withFont(style: StyleProp<TextStyle>, nested: boolean): StyleProp<TextStyle> {
  const flat = (StyleSheet.flatten(style) || {}) as TextStyle;
  if (flat.fontFamily && flat.fontFamily !== 'System') return style;
  // Nested text with no weight of its own inherits the parent's font.
  if (nested && flat.fontWeight === undefined) return style;
  const size = flat.fontSize ?? 14;
  const weightNum = flat.fontWeight === 'bold' ? 700 : Number(flat.fontWeight) || 400;
  const display = size >= DISPLAY_MIN_SIZE && weightNum >= 700;
  return [style, { fontFamily: fontForWeight(flat.fontWeight, display), fontWeight: 'normal' }];
}

export const Text = forwardRef<RNText, TextProps>(function Text({ style, ...rest }, ref) {
  const nested = useContext(InsideText);
  const inner = <RNText ref={ref} {...rest} style={withFont(style, nested)} />;
  return nested ? inner : <InsideText.Provider value>{inner}</InsideText.Provider>;
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput({ style, ...rest }, ref) {
  return <RNTextInput ref={ref} {...rest} style={withFont(style, false)} />;
});
