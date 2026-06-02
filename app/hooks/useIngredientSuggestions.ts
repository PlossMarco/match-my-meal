import { useState } from 'react';
import { supabase } from '../lib/supabase';

interface IngredientSuggestion {
  id: string;
  name: string;
  unit_suggestion: string | null;
  is_vegan: boolean;
}

export const useIngredientSuggestions = () => {
  const [suggestions, setSuggestions] = useState<IngredientSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  // Vorschläge suchen wenn User tippt
  // Nur suchen wenn mindestens 2 Zeichen eingegeben
  const searchIngredients = async (query: string) => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('ingredient_suggestions')
        .select('*')
        .ilike('name', `${query}%`) // ilike = case-insensitive Suche
        .limit(6);                  // Max 6 Vorschläge anzeigen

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