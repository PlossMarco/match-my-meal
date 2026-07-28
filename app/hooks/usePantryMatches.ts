import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';

export interface PantryMatch {
  recipe: Recipe;
  matchedCount: number;
  totalCount: number;
}

// Rangiert Rezepte danach, wie viele ihrer Zutaten (nach Name) im Lager vorhanden sind.
// v1: reiner Namensvergleich, keine Mengenprüfung.
export const usePantryMatches = (pantryNames: string[]) => {
  const [matches, setMatches] = useState<PantryMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        if (pantryNames.length === 0) { setMatches([]); setLoading(false); return; }

        const pantrySet = new Set(pantryNames.map(n => n.trim().toLowerCase()));

        const { data: ingredientsData, error: ingError } = await supabase
          .from('ingredients')
          .select('recipe_id, name');
        if (ingError) throw ingError;

        const totals = new Map<string, number>();
        const matchedCounts = new Map<string, number>();
        for (const ing of ingredientsData || []) {
          totals.set(ing.recipe_id, (totals.get(ing.recipe_id) ?? 0) + 1);
          if (pantrySet.has(String(ing.name).trim().toLowerCase())) {
            matchedCounts.set(ing.recipe_id, (matchedCounts.get(ing.recipe_id) ?? 0) + 1);
          }
        }

        const candidateIds = [...matchedCounts.keys()];
        if (candidateIds.length === 0) { setMatches([]); setLoading(false); return; }

        const { data: recipesData, error: recError } = await supabase
          .from('recipes')
          .select('*')
          .in('id', candidateIds);
        if (recError) throw recError;

        const result: PantryMatch[] = (recipesData || [])
          .map((recipe: Recipe) => ({
            recipe,
            matchedCount: matchedCounts.get(recipe.id) ?? 0,
            totalCount: totals.get(recipe.id) ?? 0,
          }))
          .sort((a, b) => (b.matchedCount / b.totalCount) - (a.matchedCount / a.totalCount));

        setMatches(result);
      } catch (err) {
        setError('Rezepte konnten nicht geladen werden');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
    // pantryNames als String verglichen, damit sich der Effekt nicht bei jedem Render (neue Array-Referenz) neu auslöst
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pantryNames.join(',')]);

  return { matches, loading, error };
};
