import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';
import { usePreferencesContext } from '../lib/PreferencesContext';

export const useHiddenRecipes = () => {
  const { hiddenRecipeIds } = usePreferencesContext();
  const [hiddenRecipes, setHiddenRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadHiddenRecipes = async () => {
      try {
        if (hiddenRecipeIds.length === 0) {
          setHiddenRecipes([]);
          setLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from('recipes')
          .select('*')
          .in('id', hiddenRecipeIds);

        if (error) throw error;
        setHiddenRecipes(data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadHiddenRecipes();
  }, [hiddenRecipeIds.length]);

  return { hiddenRecipes, loading };
};