import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';

export const useFavorites = () => {
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadFavorites = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setLoading(false);
          return;
        }

        // Erst die geswiped Rezept IDs holen
        const { data: swipes, error: swipeError } = await supabase
          .from('swipes')
          .select('recipe_id')
          .eq('user_id', user.id)
          .eq('direction', 'left');

        if (swipeError) throw swipeError;
        if (!swipes || swipes.length === 0) {
          setFavorites([]);
          setLoading(false);
          return;
        }

        // Dann die Rezepte laden
        const recipeIds = swipes.map((s: any) => s.recipe_id);
        const { data: recipes, error: recipeError } = await supabase
          .from('recipes')
          .select('*')
          .in('id', recipeIds);

        if (recipeError) throw recipeError;
        setFavorites(recipes || []);
      } catch (err) {
        setError('Favoriten konnten nicht geladen werden');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadFavorites();
  }, []);

  return { favorites, loading, error };
};