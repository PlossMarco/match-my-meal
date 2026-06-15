import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { cacheManager } from '../lib/cacheManager';

const CONFIDENCE_THRESHOLD = 10;

export interface RankedUser {
  user_id: string;
  username: string;
  recipe_count: number;
  total_score: number;
  avg_score: number;
  best_score: number;
  best_recipe_title: string;
}

export const useUserRanking = () => {
  const [users, setUsers] = useState<RankedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        // Query pre-aggregated scores from optimized view (much faster than 3 separate queries)
        const { data: scores, error } = await supabase
          .from('recipe_scores')
          .select('id, title, created_by, avg_rating, rating_count, like_count, swipe_total');

        if (error) throw error;

        // Score pro Rezept (gleiche Formel wie useRanking)
        const recipeScores = (scores ?? []).map(row => {
          const avg_rating = row.rating_count > 0 ? row.avg_rating : 0;
          const like_rate = row.swipe_total > 0 ? row.like_count / row.swipe_total : 0;
          const total_votes = row.rating_count + row.swipe_total;
          const confidence = Math.min(total_votes, CONFIDENCE_THRESHOLD) / CONFIDENCE_THRESHOLD;
          const score = ((avg_rating / 5) * 0.6 + like_rate * 0.4) * confidence;
          return { user_id: row.created_by as string, title: row.title, score };
        });

        // Nach User gruppieren
        const userMap: Record<string, { scores: number[]; titles: string[] }> = {};
        for (const rs of recipeScores) {
          if (!rs.user_id) continue;
          if (!userMap[rs.user_id]) userMap[rs.user_id] = { scores: [], titles: [] };
          userMap[rs.user_id].scores.push(rs.score);
          userMap[rs.user_id].titles.push(rs.title);
        }

        const userIds = Object.keys(userMap);
        if (!userIds.length) { setUsers([]); setLoading(false); return; }

        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, username')
          .in('id', userIds);

        const profileMap = new Map(
          (profiles ?? []).map((p: { id: string; username: string }) => [p.id, p.username])
        );

        const ranked: RankedUser[] = userIds.map(uid => {
          const { scores, titles } = userMap[uid];
          const total = scores.reduce((a, b) => a + b, 0);
          const avg = total / scores.length;
          const bestIdx = scores.indexOf(Math.max(...scores));
          return {
            user_id: uid,
            username: profileMap.get(uid) ?? 'Unbekannt',
            recipe_count: scores.length,
            total_score: Math.round(total * 100),
            avg_score: Math.round(avg * 100),
            best_score: Math.round(scores[bestIdx] * 100),
            best_recipe_title: titles[bestIdx],
          };
        });

        setUsers(ranked);
        await cacheManager.setUserRanking(ranked);
      } catch (err) {
        // Bei Fehler: Cache versuchen zu laden
        const cached = await cacheManager.getUserRanking();
        if (cached && cached.length > 0) {
          setUsers(cached);
          setError(null);
        } else {
          setError('Nutzer-Ranking konnte nicht geladen werden');
        }
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  return { users, loading, error };
};
