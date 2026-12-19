import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
  Keyboard,
  ScrollView,
  FlatList,
} from 'react-native';
import { Text, TextInput } from '../../src/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useTheme, typography, spacing, shadows, brand, fonts } from '../../src/theme';
import { useStore, FoodItem } from '../../src/store/useStore';
import { analyzeMealImage, analyzeMealText, analyzeMealBarcode, transcribeAndAnalyzeAudio, AIError, AIErrorType } from '../../src/services/ai';
import VoiceLogger from '../../src/components/VoiceLogger';
import AiConsentSheet from '../../src/components/AiConsentSheet';
import { saveProfile } from '../../src/services/db';
import { searchFoods, searchFoodsLocal, SearchResult } from '../../src/services/foodSearch';
import { sanitizeText } from '../../src/utils/sanitize';
import { RecentFoods } from '../../src/components';

type InputMode = 'search' | 'camera' | 'voice' | 'text' | 'barcode';

export default function ScanScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const isFocused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<InputMode>('search');
  const [manualText, setManualText] = useState('');
  const isScanning = useStore((s) => s.isScanning);
  const setIsScanning = useStore((s) => s.setIsScanning);
  const cameraRef = useRef<any>(null);
  const [cameraKey, setCameraKey] = useState(0);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [errorType, setErrorType] = useState<AIErrorType | null>(null);
  const isPremium = useStore((s) => s.profile.isPremium);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearch = useCallback((text: string) => {
    setSearchQuery(text);

    // Show instant local results
    const localResults = searchFoodsLocal(text);
    setSearchResults(localResults);

    // Debounce USDA API call
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (text.trim().length >= 2) {
      setIsSearching(true);
      searchTimerRef.current = setTimeout(async () => {
        try {
          const combined = await searchFoods(text);
          setSearchResults(combined);
        } catch (e) {
          // Keep local results on error
        } finally {
          setIsSearching(false);
        }
      }, 400);
    } else {
      setIsSearching(false);
      setSearchResults([]);
    }
  }, []);

  const handleSelectSearchResult = (result: SearchResult) => {
    const food: FoodItem = {
      id: result.id,
      name: result.name,
      nameUrdu: result.nameUrdu,
      calories: result.calories,
      protein: result.protein,
      carbs: result.carbs,
      fat: result.fat,
      portion: result.portion,
    };
    useStore.getState().setScanResults([food]);
    useStore.getState().setScanConfidence(0.95);
    useStore.getState().setScanImageUri(null);
    router.push('/food-detail');
  };

  // Reset camera readiness when switching modes
  const handleModeSwitch = (mode: InputMode) => {
    setActiveMode(mode);
    setIsCameraReady(false);
  };

  const getErrorMessage = (type: AIErrorType): string => {
    switch (type) {
      case 'NETWORK_ERROR': return t('camera.errorNetwork');
      case 'API_ERROR': return t('camera.errorApi');
      case 'NO_FOOD_DETECTED': return t('camera.errorNoFood');
      case 'PARSE_ERROR': return t('camera.errorParse');
      case 'BARCODE_NOT_FOUND': return "We couldn't find that product. Try a photo or type what it is.";
      case 'INSUFFICIENT_COINS': return 'You need 3 coins for an AI scan. Earn more with your streak or visit the shop.';
      default: return t('camera.error');
    }
  };

  const checkScanLimit = (): boolean => {
    const store = useStore.getState();
    if (store.profile.isPremium) return true; // Premium: unlimited, no coin cost
    if (store.profile.nutriCoins < 3) {
      Alert.alert(
        'Not Enough NutriCoins 🪙',
        `You need 3 NutriCoins per scan.\n\nYour balance: ${store.profile.nutriCoins} 🪙\n\nEarn more by maintaining your streak or visit the shop.`,
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: 'Open Shop', onPress: () => router.push('/shop' as any) },
        ]
      );
      return false;
    }
    return true;
  };

  const handleCapture = async () => {
    if (!cameraRef.current || !isCameraReady) return;
    try {
      // Small delay to ensure native camera surface is fully ready
      await new Promise((r) => setTimeout(r, 300));
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (photo) {
        setCapturedUri(photo.uri);
        setErrorType(null);
      }
    } catch (e) {
      console.error('Camera capture error:', e);
      Alert.alert('Camera Error', 'Failed to capture image. Try using the Gallery option instead.');
    }
  };

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setCapturedUri(asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri);
      setErrorType(null);
    }
  };

  // ── One-time consent before anything is sent to OpenAI ──
  const [consentVisible, setConsentVisible] = useState(false);
  const pendingAiAction = useRef<null | (() => void)>(null);

  /** Runs the action now if the user has agreed to AI processing, otherwise asks first. */
  const withAiConsent = (action: () => void) => {
    if (useStore.getState().profile.aiConsentAt) {
      action();
      return;
    }
    pendingAiAction.current = action;
    setConsentVisible(true);
  };

  const acceptAiConsent = () => {
    const store = useStore.getState();
    const aiConsentAt = new Date().toISOString();
    store.updateProfile({ aiConsentAt });
    if (store.uid) saveProfile(store.uid, { ...store.profile, aiConsentAt }).catch(() => {});
    setConsentVisible(false);
    const action = pendingAiAction.current;
    pendingAiAction.current = null;
    action?.();
  };

  const declineAiConsent = () => {
    pendingAiAction.current = null;
    setConsentVisible(false);
  };

  const handleAnalyzeImage = async () => {
    if (!capturedUri) return;
    if (!checkScanLimit()) return;
    setIsScanning(true);
    setErrorType(null);
    try {
      const store = useStore.getState();
      const result = await analyzeMealImage(capturedUri, store.profile.isPremium);
      store.setScanResults(result.foods);
      store.setScanConfidence(result.confidence);
      store.setScanImageUri(capturedUri);
      if (typeof result.nutriCoins === 'number') {
        store.updateProfile({ nutriCoins: result.nutriCoins });
      }
      store.incrementScanCount();
      router.push('/food-detail');
    } catch (e) {
      setErrorType(e instanceof AIError ? e.type : 'NETWORK_ERROR');
    } finally {
      setIsScanning(false);
    }
  };

  const handleAnalyzeText = async () => {
    const safeText = sanitizeText(manualText);
    if (!safeText) return;
    if (!checkScanLimit()) return;
    Keyboard.dismiss();
    setIsScanning(true);
    setErrorType(null);
    try {
      const store = useStore.getState();
      const result = await analyzeMealText(safeText, store.profile.isPremium);
      store.setScanResults(result.foods);
      store.setScanConfidence(result.confidence);
      store.setScanImageUri(null);
      if (typeof result.nutriCoins === 'number') {
        store.updateProfile({ nutriCoins: result.nutriCoins });
      }
      store.incrementScanCount();
      setManualText('');
      router.push('/food-detail');
    } catch (e) {
      setErrorType(e instanceof AIError ? e.type : 'NETWORK_ERROR');
    } finally {
      setIsScanning(false);
    }
  };

  const handleAnalyzeVoice = async (uri: string) => {
    if (!checkScanLimit()) return;
    setIsScanning(true);
    setErrorType(null);
    try {
      const store = useStore.getState();
      const result = await transcribeAndAnalyzeAudio(uri, store.profile.isPremium);
      store.setScanResults(result.foods);
      store.setScanConfidence(result.confidence);
      store.setScanImageUri(null);
      if (typeof result.nutriCoins === 'number') {
        store.updateProfile({ nutriCoins: result.nutriCoins });
      }
      store.incrementScanCount();
      router.push('/food-detail');
    } catch (e) {
      setErrorType(e instanceof AIError ? e.type : 'NETWORK_ERROR');
    } finally {
      setIsScanning(false);
    }
  };

  const handleBarcodeScanned = async ({ data }: { type: string; data: string }) => {
    if (isScanning) return; // Barcode lookups use Open Food Facts: free, no coins, no AI.
    setIsScanning(true);
    setErrorType(null);
    try {
      const store = useStore.getState();
      const result = await analyzeMealBarcode(data, store.profile.isPremium);
      store.setScanResults(result.foods);
      store.setScanConfidence(result.confidence);
      store.setScanImageUri(null);
      if (typeof result.nutriCoins === 'number') {
        store.updateProfile({ nutriCoins: result.nutriCoins });
      }
      store.incrementScanCount();
      router.push('/food-detail');
    } catch (e) {
      setErrorType(e instanceof AIError ? e.type : 'NETWORK_ERROR');
    } finally {
      setIsScanning(false);
    }
  };

  // ── Mode definitions ──────────────────────────────────
  const modes: { id: InputMode; icon: string; label: string; coinCost?: number }[] = [
    { id: 'search', icon: 'search', label: 'Search' },
    { id: 'camera', icon: 'camera', label: 'Snap', coinCost: 3 },
    { id: 'voice', icon: 'mic', label: 'Voice', coinCost: 3 },
    { id: 'text', icon: 'sparkles', label: 'AI Text', coinCost: 3 },
    { id: 'barcode', icon: 'barcode', label: 'Barcode', coinCost: 0 },
  ];

  // ── Preview (captured image) ──────────────────────────
  if (capturedUri) {
    return (
      <SafeAreaView style={[s.container, { backgroundColor: colors.background }]}>
        <Image source={{ uri: capturedUri }} style={s.preview} />

        {isScanning && (
          <View style={s.overlay}>
            <View style={[s.overlayCard, { backgroundColor: colors.surface }]}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[s.overlayTitle, { color: colors.textPrimary }]}>{t('camera.analyzing')}</Text>
              <Text style={[s.overlaySub, { color: colors.textMuted }]}>AI is identifying your food…</Text>
            </View>
          </View>
        )}

        {errorType && !isScanning && (
          <View style={s.overlay}>
            <View style={[s.overlayCard, { backgroundColor: colors.surface }]}>
              <Ionicons name="warning-outline" size={40} color={colors.error} />
              <Text style={[s.overlayTitle, { color: colors.textPrimary }]}>{t('camera.error')}</Text>
              <Text style={[s.overlaySub, { color: colors.textSecondary }]}>{getErrorMessage(errorType)}</Text>
              <TouchableOpacity
                style={[s.overlayBtn, { backgroundColor: colors.navPill }]}
                onPress={() => withAiConsent(handleAnalyzeImage)}
              >
                <Text style={[s.overlayBtnText, { color: colors.navPillText }]}>{t('common.retry')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setCapturedUri(null); setErrorType(null); }}>
                <Text style={[s.overlayLink, { color: colors.textSecondary }]}>{t('camera.retake')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!isScanning && !errorType && (
          <View style={s.previewControls}>
            <TouchableOpacity
              style={[s.previewBtn, { backgroundColor: colors.surface }]}
              onPress={() => setCapturedUri(null)}
            >
              <Ionicons name="refresh" size={20} color={colors.textPrimary} />
              <Text style={[s.previewBtnText, { color: colors.textPrimary }]}>{t('camera.retake')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.previewBtn, { backgroundColor: colors.navPill, flex: 1.6 }]}
              onPress={() => withAiConsent(handleAnalyzeImage)}
            >
              <Ionicons name="sparkles" size={20} color={colors.navPillText} />
              <Text style={[s.previewBtnText, { color: colors.navPillText }]}>{t('camera.usePhoto')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    );
  }

  // ── Permission gate ───────────────────────────────────
  if (!permission?.granted && (activeMode === 'camera' || activeMode === 'barcode')) {
    return (
      <SafeAreaView style={[s.container, { backgroundColor: colors.background }]}>
        {/* Mode picker always visible */}
        <ModePicker modes={modes} activeMode={activeMode} onSelect={handleModeSwitch} colors={colors} isPremium={isPremium} />
        <View style={s.permContainer}>
          <Ionicons name="camera-outline" size={64} color={colors.textMuted} />
          <Text style={[s.permTitle, { color: colors.textSecondary }]}>{t('camera.permissionRequired')}</Text>
          <TouchableOpacity
            style={[s.permBtn, { backgroundColor: colors.navPill }]}
            onPress={requestPermission}
          >
            <Text style={[s.permBtnText, { color: colors.navPillText }]}>{t('camera.grantPermission')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Main screen ───────────────────────────────────────
  return (
    <SafeAreaView style={[s.container, { backgroundColor: colors.background }]} edges={['top']}>
      <AiConsentSheet visible={consentVisible} onAccept={acceptAiConsent} onDecline={declineAiConsent} />
      {/* Header */}
      <View style={s.header}>
        <Text style={[s.headerTitle, { color: colors.textPrimary }]}>Log a meal</Text>
        <Text style={[s.headerSub, { color: colors.textSecondary }]}>
          Snap, say, type or search it
        </Text>
      </View>

      {/* ── Unified mode picker ── */}
      <ModePicker modes={modes} activeMode={activeMode} onSelect={handleModeSwitch} colors={colors} isPremium={isPremium} />

      {/* ── Mode content ── */}
      {isFocused && (activeMode === 'camera' || activeMode === 'barcode') && (
        <View style={s.cameraContainer}>
          {permission?.granted ? (
            <>
              {/* Single Shared CameraView */}
              <CameraView
                ref={cameraRef}
                style={s.camera}
                facing="back"
                onCameraReady={() => setIsCameraReady(true)}
                barcodeScannerSettings={activeMode === 'barcode' ? {
                  barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e'],
                } : undefined}
                onBarcodeScanned={(activeMode === 'barcode' && !isScanning) ? handleBarcodeScanned : undefined}
              />
              
              {/* ── Overlays based on activeMode ── */}
              {activeMode === 'camera' ? (
                <>
                  <View style={s.scanFrame}>
                    {[s.cTL, s.cTR, s.cBL, s.cBR].map((corner, i) => (
                      <View key={i} style={[s.corner, corner, { borderColor: colors.primary }]} />
                    ))}
                  </View>
                  <Text style={s.camHint}>Point camera at your meal</Text>
                  
                  <View style={s.camControls}>
                    <TouchableOpacity
                      style={[s.camSecondary, { backgroundColor: 'rgba(255,255,255,0.2)' }]}
                      onPress={handlePickImage}
                    >
                      <Ionicons name="images-outline" size={24} color="#fff" />
                      <Text style={s.camSecondaryLabel}>Gallery</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.captureBtn} onPress={handleCapture}>
                      <View style={[s.captureInner, { backgroundColor: colors.primary }]} />
                    </TouchableOpacity>
                    <View style={{ width: 72 }} />
                  </View>
                </>
              ) : (
                <>
                  <View style={[s.scanFrame, { width: 280, height: 130 }]}>
                    {[s.cTL, s.cTR, s.cBL, s.cBR].map((corner, i) => (
                      <View key={i} style={[s.corner, corner, { borderColor: colors.primary }]} />
                    ))}
                  </View>
                  <Text style={s.camHint}>Point at a product barcode</Text>
                  {isScanning && (
                    <View style={s.barcodeScanning}>
                      <ActivityIndicator color="#fff" />
                      <Text style={s.barcodeScanningText}>Looking up product…</Text>
                    </View>
                  )}
                </>
              )}
            </>
          ) : (
            <View style={s.permContainer}>
              <Ionicons name="camera-outline" size={56} color={colors.textMuted} />
              <Text style={[s.permTitle, { color: colors.textSecondary }]}>{t('camera.permissionRequired')}</Text>
              <TouchableOpacity style={[s.permBtn, { backgroundColor: colors.navPill }]} onPress={requestPermission}>
                <Text style={[s.permBtnText, { color: colors.navPillText }]}>{t('camera.grantPermission')}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* ── Search Mode ── */}
      {activeMode === 'search' && (
        <View style={s.textContainer}>
          {/* Search Input */}
          <View style={[s.searchInputCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={20} color={colors.textMuted} />
            <TextInput
              style={[s.searchInput, { color: colors.textPrimary }]}
              placeholder="Search food e.g. chicken, biryani, apple..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={handleSearch}
              autoFocus
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => { setSearchQuery(''); setSearchResults([]); }}>
                <Ionicons name="close-circle" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {/* Source badges */}
          {searchResults.length > 0 && (
            <View style={s.sourceBadgeRow}>
              <Text style={[s.sourceBadgeText, { color: colors.textMuted }]}>FREE · No coins used</Text>
              {isSearching && <ActivityIndicator size="small" color={colors.primary} />}
            </View>
          )}

          {/* Results */}
          <FlatList
            data={searchResults}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 120 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[s.searchResultCard, { backgroundColor: colors.surface }]}
                onPress={() => handleSelectSearchResult(item)}
                activeOpacity={0.7}
              >
                <View style={s.searchResultLeft}>
                  <Text style={[s.searchResultName, { color: colors.textPrimary }]}>{item.name}</Text>
                  {item.nameUrdu && <Text style={[s.searchResultUrdu, { color: colors.textSecondary }]}>{item.nameUrdu}</Text>}
                  <Text style={[s.searchResultPortion, { color: colors.textMuted }]}>{item.portion}</Text>
                </View>
                <View style={s.searchResultRight}>
                  <Text style={[s.searchResultCal, { color: colors.textPrimary }]}>{item.calories}</Text>
                  <Text style={[s.searchResultCalLabel, { color: colors.textMuted }]}>kcal</Text>
                  <View style={[s.searchSourceTag, { backgroundColor: item.source === 'local' ? colors.primary + '15' : '#007AFF15' }]}>
                    <Text style={[s.searchSourceText, { color: item.source === 'local' ? colors.primary : '#007AFF' }]}>
                      {item.source === 'local' ? '📦 Local' : '🌐 USDA'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              searchQuery.length >= 2 && !isSearching ? (
                <View style={s.emptyState}>
                  <Ionicons name="search-outline" size={48} color={colors.textMuted} />
                  <Text style={[s.emptyTitle, { color: colors.textSecondary }]}>No results found</Text>
                  <Text style={[s.emptySub, { color: colors.textMuted }]}>Try a different search, or use AI to analyze</Text>
                  {!isPremium && (
                    <TouchableOpacity
                      style={[s.aiBtn, { backgroundColor: colors.navPill }]}
                      onPress={() => {
                        setManualText(searchQuery);
                        handleModeSwitch('text');
                      }}
                    >
                      <Ionicons name="sparkles" size={16} color={colors.navPillText} />
                      <Text style={[s.aiBtnText, { color: colors.navPillText }]}>
                        Use AI Instead (3 <Image source={require('../../assets/onecoin.png')} style={{width: 14, height: 14, resizeMode: 'contain', transform: [{translateY: 2}]}} />)
                      </Text>
                    </TouchableOpacity>
                  )}
                  {isPremium && (
                    <TouchableOpacity
                      style={[s.aiBtn, { backgroundColor: colors.navPill }]}
                      onPress={() => {
                        setManualText(searchQuery);
                        handleModeSwitch('text');
                      }}
                    >
                      <Ionicons name="sparkles" size={16} color={colors.navPillText} />
                      <Text style={[s.aiBtnText, { color: colors.navPillText }]}>Use AI Instead (Free)</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : searchQuery.length < 2 ? (
                <View style={s.emptyState}>
                  <Text style={{fontSize: 48, marginBottom: 12}}>🔍</Text>
                  <Text style={[s.emptyTitle, { color: colors.textSecondary }]}>Search our food database</Text>
                  <Text style={[s.emptySub, { color: colors.textMuted }]}>80+ local foods + USDA database{`\n`}Always free, no coins needed</Text>
                </View>
              ) : null
            }
          />
        </View>
      )}

      {/* ── Voice Mode ── */}
      {activeMode === 'voice' && (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
          <VoiceLogger
            onRecorded={(uri) => withAiConsent(() => handleAnalyzeVoice(uri))}
            busy={isScanning}
            errorText={errorType ? getErrorMessage(errorType) : null}
            coinCost={isPremium ? undefined : 3}
          />
        </ScrollView>
      )}

      {/* ── AI Text Mode ── */}
      {activeMode === 'text' && (
        <ScrollView style={s.textContainer} keyboardShouldPersistTaps="handled">
          
          <View style={[s.smartLogCard, { backgroundColor: colors.surface }]}>
             <View style={s.smartLogHeader}>
                <View style={[s.smartLogIconBubble, { backgroundColor: colors.primary + '15' }]}>
                  <Ionicons name="sparkles" size={14} color={colors.primary} />
                </View>
                <Text style={[s.smartLogTitle, { color: colors.textPrimary }]}>AI Smart Log</Text>
                {!isPremium && (
                  <View style={[s.coinBadgeInline, { backgroundColor: brand.sun }]}>
                    <Text style={s.coinBadgeInlineText}>
                      3 <Image source={require('../../assets/onecoin.png')} style={{width: 12, height: 12, resizeMode: 'contain', transform: [{translateY: 2}]}} />
                    </Text>
                  </View>
                )}
             </View>
             
             <TextInput
               style={[s.textInput, { color: colors.textPrimary }]}
               placeholder="Describe your meal e.g. 2 eggs, toast with butter and a glass of milk"
               placeholderTextColor={colors.textMuted}
               multiline
               autoFocus
               value={manualText}
               onChangeText={setManualText}
               textAlignVertical="top"
             />
             
             <View style={s.smartLogFooter}>
               {errorType && !isScanning && (
                 <Text style={[s.errorText, { color: colors.error }]}>{getErrorMessage(errorType)}</Text>
               )}
               <TouchableOpacity
                 style={[
                   s.analyzeBtn,
                   { backgroundColor: manualText.trim() ? colors.primary : colors.surfaceElevated },
                 ]}
                 disabled={!manualText.trim() || isScanning}
                 onPress={() => withAiConsent(handleAnalyzeText)}
               >
                 {isScanning ? (
                   <ActivityIndicator color="#fff" size="small" />
                 ) : (
                   <Text style={[s.analyzeBtnText, { color: manualText.trim() ? '#fff' : colors.textMuted }]}>
                     {t('camera.analyzeText')}
                   </Text>
                 )}
               </TouchableOpacity>
             </View>
          </View>

          {/* Quick re-log from recents / favorites */}
          <RecentFoods onSelectFood={(food: FoodItem) => {
            useStore.getState().setScanResults([food]);
            router.push('/food-detail');
          }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ── Mode Picker Component ─────────────────────────────
function ModePicker({ modes, activeMode, onSelect, colors, isPremium }: {
  modes: { id: InputMode; icon: string; label: string; coinCost?: number }[];
  activeMode: InputMode;
  onSelect: (m: InputMode) => void;
  colors: any;
  isPremium?: boolean;
}) {
  return (
    <View style={[mp.row, { backgroundColor: colors.surface }]}>
      {modes.map((m) => {
        const active = m.id === activeMode;
        return (
          <TouchableOpacity
            key={m.id}
            style={[mp.btn, active && { backgroundColor: colors.navPill }]}
            onPress={() => onSelect(m.id)}
            activeOpacity={0.8}
          >
            <View style={mp.btnInner}>
              <Ionicons
                name={m.icon as any}
                size={18}
                color={active ? colors.navPillText : colors.textSecondary}
              />
              {/* Superscript badge */}
              {!isPremium && m.coinCost ? (
                <View style={[mp.badge, { backgroundColor: active ? 'rgba(212,242,90,0.25)' : brand.sun }]}>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 2}}>
                    <Text style={[mp.badgeText, { color: active ? colors.navPillText : brand.forest }]}>{m.coinCost}</Text>
                    <Image source={require('../../assets/onecoin.png')} style={{width: 10, height: 10, resizeMode: 'contain'}} />
                  </View>
                </View>
              ) : !m.coinCost ? (
                <View style={[mp.badge, { backgroundColor: active ? 'rgba(212,242,90,0.25)' : brand.leaf }]}>
                  <Text style={[mp.badgeText, { color: active ? colors.navPillText : brand.forest }]}>FREE</Text>
                </View>
              ) : null}
            </View>
            <Text style={[mp.label, { color: active ? colors.navPillText : colors.textSecondary }]}>
              {m.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const mp = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginHorizontal: spacing.screenHorizontal,
    borderRadius: 999,
    padding: 4,
    marginBottom: spacing.base,
  },
  btn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    borderRadius: 999,
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  badge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 5,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});

const s = StyleSheet.create({
  container: { flex: 1 },

  // Header
  header: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.base,
  },
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 13,
    marginTop: 2,
  },

  // Camera
  cameraContainer: { flex: 1, overflow: 'hidden', position: 'relative' },
  camera: { ...StyleSheet.absoluteFillObject },
  camHint: {
    position: 'absolute',
    top: 24,
    alignSelf: 'center',
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
    fontWeight: '500',
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  scanFrame: {
    width: 240,
    height: 240,
    position: 'absolute',
    alignSelf: 'center',
    top: '50%',
    marginTop: -120,
  },
  corner: { position: 'absolute', width: 28, height: 28 },
  cTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 6 },
  cTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 6 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 6 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 6 },
  camControls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: spacing['2xl'],
  },
  camSecondary: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  camSecondaryLabel: { color: '#fff', fontSize: 10, fontWeight: '600', marginTop: 2 },
  captureBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureInner: { width: 60, height: 60, borderRadius: 30 },

  // Barcode
  barcodeScanning: {
    position: 'absolute',
    bottom: 60,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    alignItems: 'center',
  },
  barcodeScanningText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  // Text mode
  textContainer: { flex: 1, paddingHorizontal: spacing.screenHorizontal },
  smartLogCard: {
    borderRadius: 24,
    padding: spacing.lg,
    paddingBottom: spacing.base,
    marginBottom: spacing.xl,
    ...shadows.md,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  smartLogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  smartLogIconBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smartLogTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  textInput: {
    ...typography.body,
    minHeight: 120,
    fontSize: 16,
    paddingBottom: 20,
  },
  smartLogFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.04)',
    paddingTop: 16,
  },
  errorText: { flex: 1, fontSize: 13, marginRight: 8 },
  analyzeBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    minWidth: 100,
    alignItems: 'center',
  },
  analyzeBtnText: { fontWeight: '700', fontSize: 15 },

  // Preview
  preview: { flex: 1 },
  previewControls: {
    position: 'absolute',
    bottom: 40,
    left: spacing.screenHorizontal,
    right: spacing.screenHorizontal,
    flexDirection: 'row',
    gap: spacing.md,
  },
  previewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: spacing.base,
    borderRadius: 16,
    ...shadows.md,
  },
  previewBtnText: { fontWeight: '700', fontSize: 15 },

  // Overlay
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.screenHorizontal,
  },
  overlayCard: {
    borderRadius: 20,
    padding: spacing['2xl'],
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
    ...shadows.lg,
  },
  overlayTitle: { fontSize: 18, fontWeight: '700' },
  overlaySub: { fontSize: 13, textAlign: 'center' },
  overlayBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 14,
    marginTop: spacing.sm,
    width: '100%',
    alignItems: 'center',
  },
  overlayBtnText: { fontWeight: '700', fontSize: 15 },
  overlayLink: { marginTop: spacing.xs, fontSize: 13 },

  // Permission
  permContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.screenHorizontal,
    gap: spacing.lg,
  },
  permTitle: { textAlign: 'center', fontSize: 15 },
  permBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 14,
  },
  permBtnText: { fontWeight: '700', fontSize: 15 },

  // Search mode
  searchInputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    borderWidth: 1,
    marginBottom: 8,
    ...shadows.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  sourceBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 12,
  },
  sourceBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  searchResultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
    ...shadows.sm,
  },
  searchResultLeft: {
    flex: 1,
    marginRight: 12,
  },
  searchResultName: {
    fontSize: 15,
    fontWeight: '700',
  },
  searchResultUrdu: {
    fontSize: 13,
    marginTop: 2,
  },
  searchResultPortion: {
    fontSize: 12,
    marginTop: 4,
  },
  searchResultRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  searchResultCal: {
    fontSize: 20,
    fontWeight: '800',
  },
  searchResultCalLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: -2,
  },
  searchSourceTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 4,
  },
  searchSourceText: {
    fontSize: 10,
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
    marginTop: 16,
  },
  aiBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  coinBadgeInline: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginLeft: 'auto',
  },
  coinBadgeInlineText: {
    fontSize: 12,
    fontWeight: '800',
    color: brand.forest,
  },
});
