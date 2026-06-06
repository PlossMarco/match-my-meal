import { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';

export const useFavorites = () => {
  // Liste der gemochten Rezepte
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Einmalig beim Laden der Komponente ausführen
  useEffect(() => {
    const loadFavorites = async () => {
      try {
        // Eingeloggten User holen
        const { data: { user } } = await supabase.auth.getUser();
        
        // Abbruch wenn kein User eingeloggt
        if (!user) {
          setLoading(false);
          return;
        }

        // Alle Swipes nach links (= gemocht) des Users holen
        // Hinweis: 'left' in der DB bedeutet nach rechts geswiped (gemocht)
        // weil react-native-deck-swiper die Richtungen vertauscht hat
        const { data: swipes, error: swipeError } = await supabase
          .from('swipes')
          .select('recipe_id')
          .eq('user_id', user.id)
          .eq('direction', 'left');

        if (swipeError) throw swipeError;
        
        // Wenn keine Favoriten vorhanden – leere Liste setzen und beenden
        if (!swipes || swipes.length === 0) {
          setFavorites([]);
          setLoading(false);
          return;
        }

        // Rezept IDs aus den Swipes extrahieren
        const recipeIds = swipes.map((s: any) => s.recipe_id);
        
        // Rezeptdetails für alle gemochten Rezepte laden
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
        // Loading immer beenden egal ob Erfolg oder Fehler
        setLoading(false);
      }
    };

    loadFavorites();
  }, []); // Leeres Array = nur einmal beim ersten Laden ausführen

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

  return { favorites, loading, error, removeFavorite };
};