import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';

export interface RankedRecipe extends Recipe {
  avg_rating: number;
  rating_count: number;
  like_rate: number;
  score: number;
}

export const useRanking = () => {
  const [ranked, setRanked] = useState<RankedRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [recipesResult, ratingsResult, swipesResult] = await Promise.all([
          supabase.from('recipes').select('*'),
          supabase.from('ratings').select('recipe_id, stars'),
          supabase.from('swipes').select('recipe_id, direction'),
        ]);

        if (recipesResult.error) throw recipesResult.error;
        const recipes = recipesResult.data ?? [];

        // Durchschnitt und Anzahl Bewertungen pro Rezept
        const ratingMap: Record<string, { sum: number; count: number }> = {};
        for (const r of ratingsResult.data ?? []) {
          if (!ratingMap[r.recipe_id]) ratingMap[r.recipe_id] = { sum: 0, count: 0 };
          ratingMap[r.recipe_id].sum += r.stars;
          ratingMap[r.recipe_id].count += 1;
        }

        // Like-Rate pro Rezept (global, alle User)
        // 'left' = gemocht (wegen Swiper-Bug in DB vertauscht)
        const swipeMap: Record<string, { likes: number; total: number }> = {};
        for (const s of swipesResult.data ?? []) {
          if (!swipeMap[s.recipe_id]) swipeMap[s.recipe_id] = { likes: 0, total: 0 };
          swipeMap[s.recipe_id].total += 1;
          if (s.direction === 'left') swipeMap[s.recipe_id].likes += 1;
        }

        const scored: RankedRecipe[] = recipes.map(recipe => {
          const r = ratingMap[recipe.id] ?? { sum: 0, count: 0 };
          const s = swipeMap[recipe.id] ?? { likes: 0, total: 0 };

          const avg_rating = r.count > 0 ? r.sum / r.count : 0;
          const like_rate = s.total > 0 ? s.likes / s.total : 0;

          // Konfidenz dämpft Rezepte mit wenigen Interaktionen
          const total_votes = r.count + s.total;
          const confidence = Math.min(total_votes, 10) / 10;

          const raw_score = (avg_rating / 5) * 0.6 + like_rate * 0.4;
          const score = raw_score * confidence;

          return { ...recipe, avg_rating, rating_count: r.count, like_rate, score };
        });

        setRanked(scored.sort((a, b) => b.score - a.score));
      } catch (err) {
        setError('Ranking konnte nicht geladen werden');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  return { ranked, loading, error };
};
