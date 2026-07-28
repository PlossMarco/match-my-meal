import { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { supabase } from '../lib/supabase';
import { ShoppingListItem } from '../types';

export interface IngredientLike {
  name: string;
  amount?: number | null;
  unit?: string | null;
}

export interface AddIngredientsResult {
  added: number;   // Anzahl neu zur Liste hinzugefügter/ergänzter Zutaten
  skipped: number; // Anzahl Zutaten, die bereits ausreichend im Lager vorhanden waren
}

// Eigenständig nutzbar (z.B. von RecipeDetailScreen), ohne den kompletten Listen-State zu laden.
// Merged in bestehende ungecheckte Einträge mit gleichem Namen+Einheit statt Duplikate anzulegen.
// Gleicht vorab gegen das Lager ab: bereits ausreichend vorhandene Zutaten werden übersprungen,
// bei teilweisem Bestand wird nur die fehlende Differenz zur Liste hinzugefügt.
export const addRecipeIngredientsToList = async (
  recipeId: string,
  ingredients: IngredientLike[]
): Promise<AddIngredientsResult> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Nicht angemeldet');

  const [{ data: existingData, error: loadError }, { data: pantryData, error: pantryError }] = await Promise.all([
    supabase.from('shopping_list_items').select('*').eq('user_id', user.id).eq('checked', false),
    supabase.from('pantry_items').select('*').eq('user_id', user.id),
  ]);
  if (loadError) throw loadError;
  if (pantryError) throw pantryError;

  const workingList: any[] = existingData ? [...existingData] : [];
  const pantry: any[] = pantryData || [];

  let added = 0;
  let skipped = 0;

  for (const ing of ingredients) {
    if (!ing.name.trim()) continue;
    const unit = ing.unit?.trim() || null;

    const pantryMatch = pantry.find((p) => p.name.trim().toLowerCase() === ing.name.trim().toLowerCase());
    let neededAmount = ing.amount ?? null;

    if (pantryMatch) {
      if (neededAmount == null || pantryMatch.amount == null) {
        // Keine genaue Menge vergleichbar – gilt als vorhanden
        skipped++;
        continue;
      }
      if (pantryMatch.amount >= neededAmount) {
        skipped++;
        continue;
      }
      // Teilweise vorhanden – nur die Differenz muss eingekauft werden
      neededAmount = Math.round((neededAmount - pantryMatch.amount) * 100) / 100;
    }

    const match = workingList.find(
      (i) => i.name.trim().toLowerCase() === ing.name.trim().toLowerCase() && (i.unit || null) === unit
    );

    if (match && neededAmount != null && match.amount != null) {
      const newAmount = Math.round((match.amount + neededAmount) * 100) / 100;
      await supabase.from('shopping_list_items').update({ amount: newAmount }).eq('id', match.id);
      match.amount = newAmount;
      added++;
    } else if (!match) {
      const { data: inserted } = await supabase
        .from('shopping_list_items')
        .insert({
          user_id: user.id, name: ing.name.trim(), amount: neededAmount, unit,
          recipe_id: recipeId, checked: false,
        })
        .select()
        .single();
      if (inserted) { workingList.push(inserted); added++; }
    } else {
      skipped++;
    }
  }

  return { added, skipped };
};

export const useShoppingList = () => {
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadItems = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setItems([]); setLoading(false); return; }

      const { data, error: loadError } = await supabase
        .from('shopping_list_items')
        .select('*')
        .eq('user_id', user.id)
        .order('checked')
        .order('created_at', { ascending: false });

      if (loadError) throw loadError;
      setItems(data || []);
    } catch (err) {
      setError('Einkaufsliste konnte nicht geladen werden');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadItems(); }, []);

  const addManualItem = async (name: string, amount?: number, unit?: string) => {
    if (!name.trim()) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error: insertError } = await supabase
        .from('shopping_list_items')
        .insert({ user_id: user.id, name: name.trim(), amount: amount ?? null, unit: unit?.trim() || null, checked: false })
        .select()
        .single();

      if (insertError) throw insertError;
      setItems(prev => [data, ...prev]);
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Eintrag konnte nicht hinzugefügt werden.');
    }
  };

  const toggleChecked = async (id: string) => {
    const item = items.find(i => i.id === id);
    if (!item) return;
    try {
      const { error: updateError } = await supabase
        .from('shopping_list_items')
        .update({ checked: !item.checked })
        .eq('id', id);
      if (updateError) throw updateError;
      setItems(prev => prev.map(i => (i.id === id ? { ...i, checked: !i.checked } : i)));
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Eintrag konnte nicht aktualisiert werden.');
    }
  };

  const removeItem = async (id: string) => {
    try {
      const { error: deleteError, count } = await supabase
        .from('shopping_list_items')
        .delete({ count: 'exact' })
        .eq('id', id);
      if (deleteError) throw deleteError;
      if (count === 0) throw new Error('Keine Zeile gelöscht – DELETE-Policy in Supabase fehlt möglicherweise');
      setItems(prev => prev.filter(i => i.id !== id));
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Eintrag konnte nicht entfernt werden.');
    }
  };

  return { items, loading, error, addManualItem, toggleChecked, removeItem, refresh: loadItems };
};
