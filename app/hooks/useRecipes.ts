import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';

export const useRecipes = () => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecipes = async (isReload = false) => {
  try {
    if (!isReload) setLoading(true);
    const { data, error } = await supabase
      .from('recipes')
      .select('*')
      .order('created_at', { ascending: false });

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
  }, []);

  return { recipes, loading, error, reload: loadRecipes };
};