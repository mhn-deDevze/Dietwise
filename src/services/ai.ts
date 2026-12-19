import { FoodItem } from '../store/useStore';
import { generateId } from '../utils/calories';
import { USE_MOCK } from '../config/api';
import { enforceRateLimit } from '../utils/rateLimit';
import { Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { callFn } from './functionsClient';

export interface AIMealResult {
  foods: FoodItem[];
  confidence: number;
  nutriCoins?: number;
}

import { Meal } from '../store/useStore';

export type AIErrorType =
  | 'NETWORK_ERROR'
  | 'API_ERROR'
  | 'PARSE_ERROR'
  | 'NO_FOOD_DETECTED'
  | 'NO_API_KEY'
  | 'TOO_MANY_REQUESTS'
  | 'INSUFFICIENT_COINS'
  | 'BARCODE_NOT_FOUND';

export class AIError extends Error {
  type: AIErrorType;
  constructor(type: AIErrorType, message: string) {
    super(message);
    this.name = 'AIError';
    this.type = type;
  }
}

function mapFoods(raw: Array<Record<string, unknown>>): FoodItem[] {
  return raw.map((f) => ({
    id: String(f.id || generateId()),
    name: String(f.name || 'Unknown Food'),
    nameUrdu: f.nameUrdu ? String(f.nameUrdu) : undefined,
    calories: Math.round(Number(f.calories) || 0),
    protein: Math.round(Number(f.protein) || 0),
    carbs: Math.round(Number(f.carbs) || 0),
    fat: Math.round(Number(f.fat) || 0),
    portion: String(f.portion || '1 serving'),
    ...(Array.isArray(f.warnings) && f.warnings.length
      ? { warnings: (f.warnings as unknown[]).map(String) }
      : {}),
  }));
}

function extractMessage(e: unknown): string {
  const msg = (e as { message?: string })?.message;
  return msg || 'Request failed';
}

function mapFnError(e: unknown): never {
  const msg = extractMessage(e);
  if (/INSUFFICIENT_COINS/i.test(msg)) {
    throw new AIError('INSUFFICIENT_COINS', 'Not enough NutriCoins for scan.');
  }
  if (/BARCODE_NOT_FOUND/i.test(msg)) {
    throw new AIError('BARCODE_NOT_FOUND', 'Product not found');
  }
  throw new AIError('API_ERROR', msg);
}

export async function analyzeMealText(text: string, isPremium = false): Promise<AIMealResult> {
  if (USE_MOCK) return mockAnalysis();
  if (!isPremium) {
    try {
      enforceRateLimit('ai_analysis', 1, 5000);
    } catch {
      throw new AIError('TOO_MANY_REQUESTS', 'Please wait a moment before analyzing again.');
    }
  }
  try {
    const out = await callFn<{ text: string }, { foods: Array<Record<string, unknown>>; confidence: number; nutriCoins?: number }>('aiScanText', { text });
    const foods = mapFoods(out.foods || []);
    if (!foods.length) throw new AIError('NO_FOOD_DETECTED', 'No food items detected');
    return { foods, confidence: Number(out.confidence || 0.7), nutriCoins: out.nutriCoins };
  } catch (e) {
    if (e instanceof AIError) throw e;
    mapFnError(e);
  }
}

const UPLOAD_MAX_EDGE = 1024;

/**
 * Scales a meal photo down to at most 1024 px on its long edge as JPEG (about 150 to 300 KB
 * instead of several MB): faster scans and lower AI cost, with no loss in food recognition.
 * Returns null if resizing is not possible, so the caller falls back to the original.
 */
async function shrinkForUpload(source: string): Promise<string | null> {
  if (Platform.OS === 'web' || !/^(file:|content:|\/|data:)/.test(source)) return null;
  try {
    const original = await ImageManipulator.manipulate(source).renderAsync();
    const longEdge = Math.max(original.width, original.height);
    const image =
      longEdge > UPLOAD_MAX_EDGE
        ? await ImageManipulator.manipulate(original)
            .resize(original.width >= original.height ? { width: UPLOAD_MAX_EDGE } : { height: UPLOAD_MAX_EDGE })
            .renderAsync()
        : original;
    const saved = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
    return saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : null;
  } catch (e) {
    console.warn('[AI] Could not resize photo, sending original:', e instanceof Error ? e.message : e);
    return null;
  }
}

export async function analyzeMealImage(imageSource: string, isPremium = false): Promise<AIMealResult> {
  if (USE_MOCK) return mockAnalysis();
  if (!isPremium) {
    try {
      enforceRateLimit('ai_analysis', 1, 5000);
    } catch {
      throw new AIError('TOO_MANY_REQUESTS', 'Please wait a moment before analyzing again.');
    }
  }

  let imageBase64: string;
  const resized = await shrinkForUpload(imageSource);
  if (resized) imageBase64 = resized;
  else if (imageSource.startsWith('data:')) imageBase64 = imageSource;
  else if (imageSource.startsWith('file://') || imageSource.startsWith('/') || imageSource.startsWith('content://')) {
    const fileData = await FileSystem.readAsStringAsync(imageSource, { encoding: 'base64' });
    imageBase64 = `data:image/jpeg;base64,${fileData}`;
  } else imageBase64 = `data:image/jpeg;base64,${imageSource}`;

  try {
    const out = await callFn<{ imageBase64: string }, { foods: Array<Record<string, unknown>>; confidence: number; nutriCoins?: number }>('aiScanImage', { imageBase64 });
    const foods = mapFoods(out.foods || []);
    if (!foods.length) throw new AIError('NO_FOOD_DETECTED', 'No food items detected');
    return { foods, confidence: Number(out.confidence || 0.7), nutriCoins: out.nutriCoins };
  } catch (e) {
    if (e instanceof AIError) throw e;
    mapFnError(e);
  }
}

export async function analyzeMealBarcode(barcode: string, isPremium = false): Promise<AIMealResult> {
  if (USE_MOCK) return mockAnalysis();
  if (!isPremium) {
    try {
      enforceRateLimit('ai_analysis', 1, 5000);
    } catch {
      throw new AIError('TOO_MANY_REQUESTS', 'Please wait a moment before analyzing again.');
    }
  }
  try {
    const out = await callFn<{ barcode: string }, { foods: Array<Record<string, unknown>>; confidence: number; nutriCoins?: number }>(
      'aiScanBarcode',
      { barcode }
    );
    const foods = mapFoods(out.foods || []);
    if (!foods.length) throw new AIError('NO_FOOD_DETECTED', 'No food items detected');
    return { foods, confidence: Number(out.confidence || 0.7), nutriCoins: out.nutriCoins };
  } catch (e) {
    if (e instanceof AIError) throw e;
    mapFnError(e);
  }
}

function audioMimeFromUri(uri: string): string {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase() || '';
  if (ext === 'webm') return 'audio/webm';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'caf') return 'audio/x-caf';
  if (ext === 'mp3') return 'audio/mpeg';
  return 'audio/m4a';
}

export async function transcribeAndAnalyzeAudio(audioUri: string, isPremium = false): Promise<AIMealResult> {
  if (USE_MOCK) return mockAnalysis();
  if (!isPremium) {
    try {
      enforceRateLimit('ai_analysis', 1, 5000);
    } catch {
      throw new AIError('TOO_MANY_REQUESTS', 'Please wait a moment before analyzing again.');
    }
  }
  const mime = audioMimeFromUri(audioUri);
  let audioBase64: string;
  if (audioUri.startsWith('data:')) audioBase64 = audioUri;
  else if (audioUri.startsWith('file://') || audioUri.startsWith('/') || audioUri.startsWith('content://')) {
    const raw = await FileSystem.readAsStringAsync(audioUri, { encoding: 'base64' });
    audioBase64 = `data:${mime};base64,${raw}`;
  } else {
    audioBase64 = `data:${mime};base64,${audioUri}`;
  }
  try {
    const out = await callFn<
      { audioBase64: string },
      { foods: Array<Record<string, unknown>>; confidence: number; nutriCoins?: number }
    >('aiScanAudio', { audioBase64 });
    const foods = mapFoods(out.foods || []);
    if (!foods.length) throw new AIError('NO_FOOD_DETECTED', 'No food items detected');
    return { foods, confidence: Number(out.confidence || 0.7), nutriCoins: out.nutriCoins };
  } catch (e) {
    if (e instanceof AIError) throw e;
    const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
    const msg = extractMessage(e);
    if (code === 'functions/unimplemented' || /unimplemented|Audio scan not implemented/i.test(msg)) {
      throw new AIError('API_ERROR', 'Audio scan is not available yet.');
    }
    mapFnError(e);
  }
}

export async function generateDailyInsights(meals: Meal[], isPremium = false): Promise<string> {
  if (USE_MOCK || !isPremium) return mockInsights();
  try {
    const payload = {
      meals: meals.map((m) => ({
        type: m.type,
        foods: m.foods.map((f) => ({
          name: f.name,
          calories: Math.round(Number(f.calories) || 0),
          protein: Math.round(Number(f.protein) || 0),
          carbs: Math.round(Number(f.carbs) || 0),
          fat: Math.round(Number(f.fat) || 0),
        })),
      })),
    };
    const out = await callFn<typeof payload, { insight: string }>('generateDailyInsight', payload);
    const text = String(out.insight || '').trim();
    return text || (await mockInsights());
  } catch (e) {
    console.warn('generateDailyInsight failed', e);
    return mockInsights();
  }
}

async function mockAnalysis(): Promise<AIMealResult> {
  await new Promise((resolve) => setTimeout(resolve, 900));
  return {
    foods: [
      { id: generateId(), name: 'Grilled Chicken Breast', calories: 284, protein: 53, carbs: 0, fat: 6, portion: '200g' },
      { id: generateId(), name: 'Steamed Rice', calories: 206, protein: 4, carbs: 45, fat: 1, portion: '1 cup' },
    ],
    confidence: 0.84,
  };
}

async function mockInsights(): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  return 'You did great with protein today. Add one fruit or high-fiber snack tomorrow for better balance.';
}