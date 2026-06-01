import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from './supabase';
import { Preferences } from '../hooks/usePreferences';

const DEFAULT_PREFERENCES: Preferences = {
  vegan: false,
  vegetarian: false,
  pescetarian: false,
  gluten_free: false,
  lactose_free: false,
  low_carb: false,
  keto: false,
  fructose_free: false,
  histamine_free: false,
  diabetes_friendly: false,
  halal: false,
  kosher: false,
  portions: 2,
  max_prep_time: 60,
};

interface PreferencesContextType {
  preferences: Preferences;
  savePreferences: (newPreferences: Preferences) => Promise<void>;
  loading: boolean;
  hiddenRecipeIds: string[];
  unhideRecipe: (recipeId: string) => Promise<void>;
  hideRecipe: (recipeId: string) => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextType>({
  preferences: DEFAULT_PREFERENCES,
  savePreferences: async () => {},
  loading: true,
  hiddenRecipeIds: [],
  unhideRecipe: async () => {},
  hideRecipe: async () => {},
});

export const PreferencesProvider = ({ children }: { children: ReactNode }) => {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [hiddenRecipeIds, setHiddenRecipeIds] = useState<string[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Präferenzen laden
        const { data: prefsData } = await supabase
          .from('user_preferences')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (prefsData) setPreferences(prefsData);

        // Ausgeblendete Rezepte laden
        const { data: hiddenData } = await supabase
          .from('user_recipe_preferences')
          .select('recipe_id')
          .eq('user_id', user.id)
          .eq('hidden', true);

        setHiddenRecipeIds(hiddenData?.map((h: any) => h.recipe_id) || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const savePreferences = async (newPreferences: Preferences) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('user_preferences')
        .upsert({
          user_id: user.id,
          ...newPreferences,
          updated_at: new Date(),
        }, { onConflict: 'user_id' });

      setPreferences(newPreferences);
    } catch (err) {
      console.error(err);
    }
  };

  const unhideRecipe = async (recipeId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('user_recipe_preferences')
        .update({ hidden: false, consecutive_dislikes: 0 })
        .eq('user_id', user.id)
        .eq('recipe_id', recipeId);

      setHiddenRecipeIds(prev => prev.filter(id => id !== recipeId));
    } catch (err) {
      console.error(err);
    }
  };

  const hideRecipe = async (recipeId: string) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from('user_recipe_preferences')
      .update({ hidden: true, updated_at: new Date() })
      .eq('user_id', user.id)
      .eq('recipe_id', recipeId);

    setHiddenRecipeIds(prev => [...prev, recipeId]);
  } catch (err) {
    console.error(err);
  }
};

  return (
    <PreferencesContext.Provider value={{ preferences, savePreferences, loading, hiddenRecipeIds, unhideRecipe, hideRecipe }}>
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferencesContext = () => useContext(PreferencesContext);