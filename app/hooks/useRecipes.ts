import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';
import { Preferences } from './usePreferences';

export const useRecipes = (preferences?: Preferences) => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecipes = async (isReload = false) => {
    console.log('Loading recipes with vegan:', preferences?.vegan);
    console.log('Loading with preferences:', preferences);
    try {
      if (!isReload) setLoading(true);

      let query = supabase
        .from('recipes')
        .select('*')
        .order('created_at', { ascending: false });

      if (preferences) {
        if (preferences.vegan) query = query.eq('vegan', true);
        if (preferences.vegetarian) query = query.eq('vegetarian', true);
        if (preferences.gluten_free) query = query.eq('gluten_free', true);
        if (preferences.lactose_free) query = query.eq('lactose_free', true);
        if (preferences.max_prep_time) query = query.lte('prep_time', preferences.max_prep_time);
      }

      const { data, error } = await query;
      if (error) throw error;
      setRecipes(data || []);
    } catch (err) {
      setError('Rezepte konnten nicht geladen werden');
      console.error(err);
    } finally {
      if (!isReload) setLoading(false);
    }
  };

 useEffect(() => {
  loadRecipes();
}, [
  preferences?.vegan,
  preferences?.vegetarian,
  preferences?.pescetarian,
  preferences?.gluten_free,
  preferences?.lactose_free,
  preferences?.low_carb,
  preferences?.keto,
  preferences?.fructose_free,
  preferences?.histamine_free,
  preferences?.diabetes_friendly,
  preferences?.halal,
  preferences?.kosher,
  preferences?.max_prep_time,
]);
  return { recipes, loading, error, reload: loadRecipes };
};