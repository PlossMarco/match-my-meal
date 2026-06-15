import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { cacheManager } from '../lib/cacheManager';
import { Recipe } from '../types';

export interface RankedRecipe extends Recipe {
  avg_rating: number;
  rating_count: number;
  like_rate: number;
  score: number;
}

const CONFIDENCE_THRESHOLD = 10;

export const useRanking = () => {
  const [ranked, setRanked] = useState<RankedRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        // Query pre-aggregated scores from SQL view
        const { data, error } = await supabase
          .from('recipe_scores')
          .select('*');

        if (error) throw error;

        const scored: RankedRecipe[] = (data ?? []).map(row => {
          const avg_rating = row.rating_count > 0 ? row.avg_rating : 0;
          const like_rate = row.swipe_total > 0 ? row.like_count / row.swipe_total : 0;

          // Konfidenz dämpft Rezepte mit wenigen Interaktionen
          const total_votes = row.rating_count + row.swipe_total;
          const confidence = Math.min(total_votes, CONFIDENCE_THRESHOLD) / CONFIDENCE_THRESHOLD;

          const raw_score = (avg_rating / 5) * 0.6 + like_rate * 0.4;
          const score = raw_score * confidence;

          return {
            ...row,
            avg_rating,
            like_rate,
            score,
          } as RankedRecipe;
        });

        setRanked(scored.sort((a, b) => b.score - a.score));
        await cacheManager.setRanking(scored.sort((a, b) => b.score - a.score));
      } catch (err) {
        // Bei Fehler: Cache versuchen zu laden
        const cached = await cacheManager.getRanking();
        if (cached && cached.length > 0) {
          setRanked(cached);
          setError(null);
        } else {
          setError('Ranking konnte nicht geladen werden');
        }
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  return { ranked, loading, error };
};
