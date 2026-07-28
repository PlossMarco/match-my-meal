import { Recipe } from '../types';

export type ExertionLevel = 'niedrig' | 'mittel' | 'hoch';

// Grobe, bewusst einfache Heuristik – es gibt keine echte Kalorienbedarfsberechnung.
// Schwellwerte sind Konstanten und können bei Bedarf angepasst werden.
const CALORIE_THRESHOLDS = { niedrig: 250, mittel: 600 };
const STEP_THRESHOLDS = { niedrig: 4000, mittel: 9000 };

export const classifyExertion = (activeCalories: number | null, steps: number | null): ExertionLevel | null => {
  if (activeCalories != null) {
    if (activeCalories < CALORIE_THRESHOLDS.niedrig) return 'niedrig';
    if (activeCalories < CALORIE_THRESHOLDS.mittel) return 'mittel';
    return 'hoch';
  }
  if (steps != null) {
    if (steps < STEP_THRESHOLDS.niedrig) return 'niedrig';
    if (steps < STEP_THRESHOLDS.mittel) return 'mittel';
    return 'hoch';
  }
  return null;
};

// Nutzt die vorhandenen booleschen Nährwert-Flags am Rezept – es gibt keine numerischen Kalorienwerte im Datenmodell.
export const scoreRecipeForExertion = (recipe: Recipe, level: ExertionLevel): number => {
  let score = 0;
  if (level === 'hoch') {
    if (recipe.high_protein) score += 2;
    if (recipe.high_calorie) score += 1;
    if (recipe.high_fiber) score += 1;
    if (recipe.ultra_processed) score -= 2;
  } else if (level === 'niedrig') {
    if (recipe.high_calorie) score -= 2;
    if (recipe.high_sat_fat) score -= 1;
    if (recipe.high_sugar) score -= 1;
    if (recipe.high_fiber) score += 1;
  } else {
    if (recipe.high_protein) score += 1;
  }
  return score;
};

export const sortFavoritesByExertion = (recipes: Recipe[], level: ExertionLevel): Recipe[] =>
  [...recipes].sort((a, b) => scoreRecipeForExertion(b, level) - scoreRecipeForExertion(a, level));
