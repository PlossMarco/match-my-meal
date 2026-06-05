import { useState } from 'react';
import { supabase } from '../lib/supabase';

// Interface für Zutaten Vorschläge
// is_category unterscheidet zwischen spezifischen Zutaten und Oberbegriffen
export interface IngredientSuggestion {
  id: string;
  name: string;
  unit_suggestion: string | null;
  is_vegan: boolean;
  is_category: boolean;
  high_protein: boolean;
  high_fiber: boolean;
  anti_inflammatory: boolean;
  high_sat_fat: boolean;
  high_sugar: boolean;
  high_sodium: boolean;
  ultra_processed: boolean;
  high_calorie: boolean;
}

export const useIngredientSuggestions = () => {
  const [suggestions, setSuggestions] = useState<IngredientSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  // Vorschläge suchen wenn User tippt
  // Kategorien werden zuerst angezeigt damit User schnell einen Oberbegriff wählen kann
  const searchIngredients = async (query: string) => {
    // Mindestens 2 Zeichen nötig um Suche zu starten
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('ingredient_suggestions')
        .select('*')
        .ilike('name', `${query}%`)           // case-insensitive Suche vom Anfang des Namens
        .order('is_category', { ascending: false }) // Kategorien zuerst (true > false)
        .limit(8);                             // Etwas mehr als vorher wegen Kategorien

      if (error) throw error;
      setSuggestions(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Vorschläge zurücksetzen wenn Eingabe beendet
  const clearSuggestions = () => setSuggestions([]);

  return { suggestions, loading, searchIngredients, clearSuggestions };
};