import { useState } from 'react';
import { supabase } from '../lib/supabase';

interface UtensilSuggestion {
  id: string;
  name: string;
}

export const useUtensilSuggestions = () => {
  const [suggestions, setSuggestions] = useState<UtensilSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  // Vorschläge suchen wenn User tippt
  // Mindestens 2 Zeichen nötig
  const searchUtensils = async (query: string) => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('utensil_suggestions')
        .select('*')
        .ilike('name', `${query}%`) // case-insensitive Suche
        .limit(6);                  // Max 6 Vorschläge

      if (error) throw error;
      setSuggestions(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Vorschläge zurücksetzen
  const clearSuggestions = () => setSuggestions([]);

  return { suggestions, loading, searchUtensils, clearSuggestions };
};