import { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';

export const useFavorites = () => {
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFavorites = async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) { setLoading(false); return; }

      // 'left' in der DB = gemocht (react-native-deck-swiper Bug)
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

  useEffect(() => { loadFavorites(); }, []);

  const removeFavorite = async (recipeId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error: deleteError, count } = await supabase
        .from('swipes')
        .delete({ count: 'exact' })
        .eq('user_id', user.id)
        .eq('recipe_id', recipeId)
        .eq('direction', 'left');

      if (deleteError) throw deleteError;
      if (count === 0) throw new Error('Keine Zeilen gelöscht – DELETE-Policy in Supabase fehlt möglicherweise');
      setFavorites(prev => prev.filter(r => r.id !== recipeId));
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Favorit konnte nicht entfernt werden. Bitte versuche es erneut.');
    }
  };

  return { favorites, loading, error, removeFavorite, refresh: loadFavorites };
};