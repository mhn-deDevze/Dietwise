import { searchLocalFoods, LocalFood } from '../data/localFoodDb';
import { callFn } from './functionsClient';

export interface SearchResult {
  id: string;
  name: string;
  nameUrdu?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  portion: string;
  source: 'local' | 'usda';
}

function localToResult(food: LocalFood): SearchResult {
  return {
    id: food.id,
    name: food.name,
    nameUrdu: food.nameUrdu,
    calories: food.calories,
    protein: food.protein,
    carbs: food.carbs,
    fat: food.fat,
    portion: food.portion,
    source: 'local',
  };
}

function mapSource(src: string): 'local' | 'usda' {
  return src && (src.includes('usda') || src === 'ifct') ? 'usda' : 'local';
}

export async function searchFoods(query: string): Promise<SearchResult[]> {
  if (!query || query.trim().length < 2) return [];
  try {
    const out = await callFn<{ q: string; limit: number }, { results: Array<Record<string, unknown>> }>('foodSearch', {
      q: query.trim(),
      limit: 25,
    });
    return (out.results || []).map((r) => ({
      id: String(r.id || ''),
      name: String(r.name || 'Unknown'),
      calories: Number(r.calories || 0),
      protein: Number(r.protein || 0),
      carbs: Number(r.carbs || 0),
      fat: Number(r.fat || 0),
      portion: String(r.portion || '100g'),
      source: mapSource(String(r.source || 'local')),
    }));
  } catch {
    return searchFoodsLocal(query);
  }
}

export function searchFoodsLocal(query: string): SearchResult[] {
  if (!query || query.trim().length < 2) return [];
  return searchLocalFoods(query).map(localToResult);
}