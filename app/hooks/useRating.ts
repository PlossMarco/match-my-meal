import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export const useRating = (recipeId: string) => {
  const [userRating, setUserRating] = useState<number | null>(null); // Bewertung des aktuellen Users (null = noch keine)
  const [averageRating, setAverageRating] = useState(0);             // Durchschnitt aller Bewertungen
  const [ratingCount, setRatingCount] = useState(0);                 // Anzahl der Bewertungen
  const [loading, setLoading] = useState(true);

  // Bewertungen laden – sowohl die eigene als auch den Durchschnitt
  const loadRatings = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Alle Bewertungen für dieses Rezept holen (für Durchschnitt und Anzahl)
      const { data: allRatings } = await supabase
        .from('ratings')
        .select('stars, user_id')
        .eq('recipe_id', recipeId);

      if (allRatings && allRatings.length > 0) {
        const sum = allRatings.reduce((acc, r) => acc + r.stars, 0);
        setAverageRating(sum / allRatings.length);
        setRatingCount(allRatings.length);

        // Eigene Bewertung herausfiltern
        const own = allRatings.find(r => r.user_id === user?.id);
        setUserRating(own ? own.stars : null);
      } else {
        setAverageRating(0);
        setRatingCount(0);
        setUserRating(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [recipeId]);

  useEffect(() => {
    loadRatings();
  }, [loadRatings]);

  // Bewertung abgeben oder ändern – upsert nutzt den UNIQUE(user_id, recipe_id) Constraint
  const submitRating = async (stars: number) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('ratings').upsert(
        {
          user_id: user.id,
          recipe_id: recipeId,
          stars,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,recipe_id' } // Bei Konflikt (schon bewertet) wird aktualisiert statt neu eingefügt
      );

      // Lokal neu laden damit UI und Durchschnitt aktuell sind
      await loadRatings();
    } catch (err) {
      console.error(err);
    }
  };

  // Eigene Bewertung löschen
  const deleteRating = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('ratings')
        .delete()
        .eq('user_id', user.id)
        .eq('recipe_id', recipeId);

      await loadRatings();
    } catch (err) {
      console.error(err);
    }
  };

  return { userRating, averageRating, ratingCount, loading, submitRating, deleteRating };
};