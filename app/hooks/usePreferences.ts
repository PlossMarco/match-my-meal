import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export interface Preferences {
  vegan: boolean;
  vegetarian: boolean;
  pescetarian: boolean;
  gluten_free: boolean;
  lactose_free: boolean;
  low_carb: boolean;
  keto: boolean;
  fructose_free: boolean;
  histamine_free: boolean;
  diabetes_friendly: boolean;
  halal: boolean;
  kosher: boolean;
  portions: number;
  max_prep_time: number;
}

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

export const usePreferences = () => {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data } = await supabase
          .from('user_preferences')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (data) setPreferences(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadPreferences();
  }, []);

  const savePreferences = async (newPreferences: Preferences) => {
    try {
      setSaving(true);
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
    } finally {
      setSaving(false);
    }
  };

  return { preferences, loading, saving, savePreferences };
};