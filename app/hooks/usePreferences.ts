import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

// Alle verfügbaren Präferenzen eines Users
// Wird sowohl im Hook als auch im Context verwendet
export interface Preferences {
  // Ernährungsstile
  vegan: boolean;
  vegetarian: boolean;
  pescetarian: boolean;
  low_carb: boolean;
  keto: boolean;
  // Unverträglichkeiten
  gluten_free: boolean;
  lactose_free: boolean;
  fructose_free: boolean;
  histamine_free: boolean;
  diabetes_friendly: boolean;
  // Religiöse Einschränkungen
  halal: boolean;
  kosher: boolean;
  // Allgemein
  portions: number;       // Standardportionen für Rezepte
  max_prep_time: number;  // Maximale Zubereitungszeit in Minuten
}

// Standardwerte wenn noch keine Präferenzen gespeichert sind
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
  portions: 2,       // Standard: 2 Portionen
  max_prep_time: 60, // Standard: max. 60 Minuten
};

// Hinweis: Dieser Hook wird aktuell nicht direkt genutzt
// Stattdessen läuft alles über PreferencesContext (lib/PreferencesContext.tsx)
// Der Hook bleibt für das Preferences Interface das überall importiert wird
export const usePreferences = () => {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Präferenzen einmalig beim Start laden
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // maybeSingle() gibt null zurück wenn kein Eintrag existiert
        // single() würde einen Fehler werfen – daher maybeSingle()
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

  // Präferenzen in der Datenbank speichern
  const savePreferences = async (newPreferences: Preferences) => {
    try {
      setSaving(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // upsert = insert wenn nicht vorhanden, update wenn vorhanden
      // onConflict: 'user_id' = bei doppeltem user_id updaten statt neuen Eintrag erstellen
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