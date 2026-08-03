import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from './supabase';
import { Preferences } from '../hooks/usePreferences';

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
  portions: 2,
  max_prep_time: 60,
};

// TypeScript Interface – definiert was der Context nach außen anbietet
interface PreferencesContextType {
  preferences: Preferences;
  savePreferences: (newPreferences: Preferences) => Promise<void>;
  loading: boolean;
  hiddenRecipeIds: string[];
  unhideRecipe: (recipeId: string) => Promise<void>;
  hideRecipe: (recipeId: string) => Promise<void>;
  favoriteRecipeIds: string[];        // IDs aller gemochten Rezepte (direction='left')
  addFavoriteRecipeId: (id: string) => void;
  removeFavoriteRecipeId: (id: string) => void;
}

// Context erstellen mit Standardwerten als Fallback
// Diese Werte werden genutzt wenn kein Provider vorhanden ist
const PreferencesContext = createContext<PreferencesContextType>({
  preferences: DEFAULT_PREFERENCES,
  savePreferences: async () => {},
  loading: true,
  hiddenRecipeIds: [],
  unhideRecipe: async () => {},
  hideRecipe: async () => {},
  favoriteRecipeIds: [],
  addFavoriteRecipeId: () => {},
  removeFavoriteRecipeId: () => {},
});

// Provider – wrapping die gesamte App in App.tsx
// Alle Kind-Komponenten haben Zugriff auf diesen Context
export const PreferencesProvider = ({ children }: { children: ReactNode }) => {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [hiddenRecipeIds, setHiddenRecipeIds] = useState<string[]>([]);
  const [favoriteRecipeIds, setFavoriteRecipeIds] = useState<string[]>([]);

  // Einmalig beim Start laden – Präferenzen und ausgeblendete Rezepte
  useEffect(() => {
    const loadData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Benutzer Präferenzen laden
        // maybeSingle() gibt null zurück wenn kein Eintrag existiert
        const { data: prefsData } = await supabase
          .from('user_preferences')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (prefsData) setPreferences(prefsData);

        // IDs aller ausgeblendeten Rezepte laden
        const { data: hiddenData } = await supabase
          .from('user_recipe_preferences')
          .select('recipe_id')
          .eq('user_id', user.id)
          .eq('hidden', true);

        setHiddenRecipeIds(hiddenData?.map((h: any) => h.recipe_id) || []);

        // IDs aller gemochten Rezepte laden (direction='left' = nach rechts geswiped)
        const { data: favData } = await supabase
          .from('swipes')
          .select('recipe_id')
          .eq('user_id', user.id)
          .eq('direction', 'left');

        setFavoriteRecipeIds(favData?.map((s: any) => s.recipe_id) || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []); // Leeres Array = nur einmal beim ersten Laden ausführen

  // Präferenzen speichern und globalen State aktualisieren
  // upsert = insert wenn nicht vorhanden, update wenn vorhanden
  const savePreferences = async (newPreferences: Preferences) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('user_preferences')
        .upsert({
          user_id: user.id,
          ...newPreferences,
          updated_at: new Date(),
        }, { onConflict: 'user_id' }); // Bei doppeltem user_id updaten

      // Vorher wurde der Fehler verworfen und der State trotzdem gesetzt:
      // die App sah gespeichert aus, beim naechsten Start waren die alten
      // Werte zurueck. Jetzt gewinnt die Datenbank.
      if (error) {
        console.error('Präferenzen konnten nicht gespeichert werden:', error);
        return;
      }

      setPreferences(newPreferences);
    } catch (err) {
      console.error(err);
    }
  };

  // Rezept wieder einblenden – entfernt es aus hiddenRecipeIds
  // consecutive_dislikes wird zurückgesetzt damit es erneut ausgeblendet werden kann
  const unhideRecipe = async (recipeId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('user_recipe_preferences')
        .update({ hidden: false, consecutive_dislikes: 0 })
        .eq('user_id', user.id)
        .eq('recipe_id', recipeId);

      // Rezept ID aus der lokalen Liste entfernen
      setHiddenRecipeIds(prev => prev.filter(id => id !== recipeId));
    } catch (err) {
      console.error(err);
    }
  };

  const addFavoriteRecipeId = (id: string) => {
    setFavoriteRecipeIds(prev => [...prev, id]);
  };

  const removeFavoriteRecipeId = (id: string) => {
    setFavoriteRecipeIds(prev => prev.filter(fid => fid !== id));
  };

  // Rezept dauerhaft ausblenden – fügt es zu hiddenRecipeIds hinzu
  // Wird von useSwipe aufgerufen wenn User "Ja, ausblenden" bestätigt
  const hideRecipe = async (recipeId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('user_recipe_preferences')
        .update({ hidden: true, updated_at: new Date() })
        .eq('user_id', user.id)
        .eq('recipe_id', recipeId);

      // Rezept ID zur lokalen Liste hinzufügen
      setHiddenRecipeIds(prev => [...prev, recipeId]);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    // Alle Werte und Funktionen für Kind-Komponenten bereitstellen
    <PreferencesContext.Provider value={{ preferences, savePreferences, loading, hiddenRecipeIds, unhideRecipe, hideRecipe, favoriteRecipeIds, addFavoriteRecipeId, removeFavoriteRecipeId }}>
      {children}
    </PreferencesContext.Provider>
  );
};

// Custom Hook – vereinfacht den Zugriff auf den Context
// Nutzung: const { preferences } = usePreferencesContext();
export const usePreferencesContext = () => useContext(PreferencesContext);