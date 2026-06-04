import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';
import { Preferences } from './usePreferences';

export const useRecipes = (
  preferences?: Preferences,    // Optionale Filtereinstellungen des Users
  hiddenRecipeIds: string[] = [] // IDs der ausgeblendeten Rezepte, Standard: leeres Array
) => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecipes = async (isReload = false) => {
    try {
      // Bei Reload kein Ladeindikator anzeigen damit der Screen nicht flackert
      if (!isReload) setLoading(true);

      const hiddenIds = hiddenRecipeIds;

      // Basisabfrage – neueste Rezepte zuerst
      let query = supabase
        .from('recipes')
        .select('*')
        .order('created_at', { ascending: false });

      // Ausgeblendete Rezepte aus den Ergebnissen ausschließen
      if (hiddenIds.length > 0) {
        query = query.not('id', 'in', `(${hiddenIds.join(',')})`);
      }

      // Präferenzfilter anwenden – nur aktive Filter werden berücksichtigt
      if (preferences) {
        if (preferences.vegan) query = query.eq('vegan', true);
        if (preferences.vegetarian) query = query.eq('vegetarian', true);
        if (preferences.pescetarian) query = query.eq('pescetarian', true);
        if (preferences.low_carb) query = query.eq('low_carb', true);
        if (preferences.keto) query = query.eq('keto', true);   
        if (preferences.gluten_free) query = query.eq('gluten_free', true);
        if (preferences.lactose_free) query = query.eq('lactose_free', true);
        if (preferences.fructose_free) query = query.eq('fructose_free', true);
        if (preferences.histamine_free) query = query.eq('histamine_free', true);
        if (preferences.diabetes_friendly) query = query.eq('diabetes_friendly', true);
        if (preferences.halal) query = query.eq('halal', true);
        if (preferences.kosher) query = query.eq('kosher', true);
        // max_prep_time: lte = less than or equal = kleiner oder gleich
        if (preferences.max_prep_time) query = query.lte('prep_time', preferences.max_prep_time);
      }

      const { data, error } = await query;
      if (error) throw error;
      setRecipes(data || []);
    } catch (err) {
      setError('Rezepte konnten nicht geladen werden');
      console.error(err);
    } finally {
      // Bei Reload Loading State nicht zurücksetzen
      if (!isReload) setLoading(false);
    }
  };

  // Rezepte neu laden wenn sich Präferenzen oder ausgeblendete Rezepte ändern
  // Jede Präferenz einzeln als Dependency damit React Änderungen erkennt
  // (Objekte direkt als Dependency würden immer als "neu" gelten)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    hiddenRecipeIds.join(','), // join statt Array direkt – Array-Referenz wäre immer "neu"
  ]);

  // reload wird im SwipeScreen aufgerufen wenn alle Karten geswiped wurden
  return { recipes, loading, error, reload: loadRecipes };
};