import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';
import { usePreferencesContext } from '../lib/PreferencesContext';

export const useHiddenRecipes = () => {
  // Ausgeblendete Rezept IDs aus dem globalen Context holen
  // Wenn sich diese Liste ändert, lädt der Hook automatisch neu
  const { hiddenRecipeIds } = usePreferencesContext();
  
  // Vollständige Rezeptdetails der ausgeblendeten Rezepte
  const [hiddenRecipes, setHiddenRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  // Neu laden wenn sich die Anzahl der ausgeblendeten Rezepte ändert
  useEffect(() => {
    const loadHiddenRecipes = async () => {
      try {
        // Wenn keine Rezepte ausgeblendet – leere Liste setzen und beenden
        if (hiddenRecipeIds.length === 0) {
          setHiddenRecipes([]);
          setLoading(false);
          return;
        }

        // Rezeptdetails für alle ausgeblendeten IDs laden
        const { data, error } = await supabase
          .from('recipes')
          .select('*')
          .in('id', hiddenRecipeIds);

        if (error) throw error;
        setHiddenRecipes(data || []);
      } catch (err) {
        console.error(err);
      } finally {
        // Loading immer beenden egal ob Erfolg oder Fehler
        setLoading(false);
      }
    };

    loadHiddenRecipes();
  }, [hiddenRecipeIds.length]); // Neu laden wenn sich die Anzahl ändert

  return { hiddenRecipes, loading };
};