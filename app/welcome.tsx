import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Text } from '../src/components/AppText';
import { Sage } from '../src/components/Sage';
import { brand, fonts } from '../src/theme';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={s.container}>
      <StatusBar style="dark" />
      <Text style={s.logo}>
        dietwise<Text style={{ color: brand.leaf, fontFamily: fonts.display }}>.</Text>
      </Text>

      <View style={s.stage}>
        <View style={s.disc} />
        <View style={{ position: 'relative' }}>
          <Sage pose="wave" size={250} />
        </View>
        <View style={[s.tag, { backgroundColor: brand.tangerine, top: 24, right: 0, transform: [{ rotate: '6deg' }] }]}>
          <Text style={s.tagText}>Snap a plate</Text>
        </View>
        <View style={[s.tag, { backgroundColor: brand.sky, bottom: 36, left: 0, transform: [{ rotate: '-5deg' }] }]}>
          <Text style={s.tagText}>Sip more water</Text>
        </View>
        <View style={[s.tag, { backgroundColor: brand.lilac, bottom: 4, right: 14, transform: [{ rotate: '3deg' }] }]}>
          <Text style={s.tagText}>Fast smarter</Text>
        </View>
      </View>

      <View style={s.copy}>
        <Text style={s.title}>Eat well,{'\n'}the wise way.</Text>
        <Text style={s.body}>Take a photo of any meal and Sage works out the calories and macros in seconds.</Text>
      </View>

      <View style={s.actions}>
        <TouchableOpacity style={s.primary} onPress={() => router.push('/signup')} activeOpacity={0.85} accessibilityRole="button">
          <Text style={s.primaryText}>Get started</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.secondary} onPress={() => router.push('/login')} activeOpacity={0.85} accessibilityRole="button">
          <Text style={s.secondaryText}>I already have an account</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: brand.zest, paddingHorizontal: 24, paddingBottom: 16 },
  logo: { fontFamily: fonts.display, fontSize: 26, color: brand.forest, letterSpacing: -0.5, marginTop: 12 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 300 },
  disc: { position: 'absolute', width: 290, height: 290, borderRadius: 145, backgroundColor: brand.forest },
  tag: { position: 'absolute', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  tagText: { fontWeight: '700', fontSize: 13, color: brand.forest },
  copy: { gap: 12, marginBottom: 28 },
  title: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: -1, color: brand.forest },
  body: { fontSize: 16, lineHeight: 24, color: brand.forest },
  actions: { gap: 10 },
  primary: { height: 56, borderRadius: 999, backgroundColor: brand.forest, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: brand.oat, fontWeight: '700', fontSize: 17 },
  secondary: { height: 56, borderRadius: 999, borderWidth: 2, borderColor: brand.forest, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: brand.forest, fontWeight: '700', fontSize: 16 },
});
