import { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { supabase } from '../lib/supabase';
import { PantryItem } from '../types';

export interface IngredientLike {
  name: string;
  amount?: number | null;
  unit?: string | null;
}

export const usePantry = () => {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadItems = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setItems([]); setLoading(false); return; }

      const { data, error: loadError } = await supabase
        .from('pantry_items')
        .select('*')
        .eq('user_id', user.id)
        .order('name');

      if (loadError) throw loadError;
      setItems(data || []);
    } catch (err) {
      setError('Lager konnte nicht geladen werden');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadItems(); }, []);

  const addItem = async (name: string, amount?: number, unit?: string) => {
    if (!name.trim()) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error: upsertError } = await supabase
        .from('pantry_items')
        .upsert(
          { user_id: user.id, name: name.trim(), amount: amount ?? null, unit: unit?.trim() || null, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,name' }
        )
        .select()
        .single();

      if (upsertError) throw upsertError;
      setItems(prev => {
        const existingIndex = prev.findIndex(i => i.id === data.id);
        if (existingIndex >= 0) {
          const next = [...prev];
          next[existingIndex] = data;
          return next;
        }
        return [...prev, data].sort((a, b) => a.name.localeCompare(b.name));
      });
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Zutat konnte nicht zum Lager hinzugefügt werden.');
    }
  };

  const updateItem = async (id: string, patch: { amount?: number | null; unit?: string | null }) => {
    try {
      const { data, error: updateError } = await supabase
        .from('pantry_items')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (updateError) throw updateError;
      setItems(prev => prev.map(i => (i.id === id ? data : i)));
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Zutat konnte nicht aktualisiert werden.');
    }
  };

  const removeItem = async (id: string) => {
    try {
      const { error: deleteError, count } = await supabase
        .from('pantry_items')
        .delete({ count: 'exact' })
        .eq('id', id);

      if (deleteError) throw deleteError;
      if (count === 0) throw new Error('Keine Zeile gelöscht – DELETE-Policy in Supabase fehlt möglicherweise');
      setItems(prev => prev.filter(i => i.id !== id));
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Zutat konnte nicht entfernt werden.');
    }
  };

  const clearAll = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { error: deleteError } = await supabase
        .from('pantry_items')
        .delete()
        .eq('user_id', user.id);
      if (deleteError) throw deleteError;
      setItems([]);
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Lager konnte nicht geleert werden.');
    }
  };

  // Zieht verbrauchte Mengen ab bzw. entfernt Einträge ganz, wenn Menge fehlt oder aufgebraucht ist
  const deductIngredients = async (ingredients: IngredientLike[]) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      for (const ing of ingredients) {
        const match = items.find(i => i.name.trim().toLowerCase() === ing.name.trim().toLowerCase());
        if (!match) continue;

        const remaining = match.amount != null && ing.amount != null
          ? Math.round((match.amount - ing.amount) * 100) / 100
          : null;

        if (remaining === null || remaining <= 0) {
          await supabase.from('pantry_items').delete().eq('id', match.id);
        } else {
          await supabase.from('pantry_items').update({ amount: remaining, updated_at: new Date().toISOString() }).eq('id', match.id);
        }
      }
      await loadItems();
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Lager konnte nicht aktualisiert werden.');
    }
  };

  return { items, loading, error, addItem, updateItem, removeItem, clearAll, deductIngredients, refresh: loadItems };
};
