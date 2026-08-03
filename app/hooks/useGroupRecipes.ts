import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';
import { Preferences } from './usePreferences';

// Gleicher gewichteter Shuffle wie in useRecipes
const weightedShuffle = (items: Recipe[], getWeight: (r: Recipe) => number): Recipe[] =>
  items
    .map(item => ({ item, key: Math.random() ** (1 / Math.max(getWeight(item), 0.001)) }))
    .sort((a, b) => b.key - a.key)
    .map(({ item }) => item);

// Kombiniert alle Mitglieds-Präferenzen zur restriktivsten Schnittmenge:
// Boolean-Filter: wenn IRGENDEIN Mitglied eine Einschränkung hat, gilt sie für alle.
// max_prep_time: kleinster Wert (striktestes Limit) gewinnt.
const combinePreferences = (rows: Partial<Preferences>[]): Partial<Preferences> => {
  if (!rows.length) return {};
  const combined: Partial<Preferences> = {};
  const boolKeys: (keyof Preferences)[] = [
    'vegan', 'vegetarian', 'pescetarian', 'low_carb', 'keto',
    'gluten_free', 'lactose_free', 'fructose_free', 'histamine_free',
    'diabetes_friendly', 'halal', 'kosher',
  ];
  for (const key of boolKeys) {
    if (rows.some(r => r[key])) (combined as Record<string, unknown>)[key] = true;
  }
  // Vegan impliziert Vegetarisch – redundanten Filter vermeiden
  if (combined.vegan) delete combined.vegetarian;

  return combined;
};

export const useGroupRecipes = (groupId: string, excludedIds: string[] = []) => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const excludedKey = excludedIds.join(',');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      // 1. Gruppenmitglieder laden
      const { data: members } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', groupId)
        .is('suspended_at', null);
      const memberIds = (members ?? []).map((m: { user_id: string }) => m.user_id);

      // 2. Präferenzen aller Mitglieder laden + kombinieren
      //    Diät-Flags: Union aller Mitglieder (restriktivste Schnittmenge)
      //    max_prep_time: nur vom Gruppenersteller
      const { data: groupRow } = await supabase
        .from('groups')
        .select('leader_id')
        .eq('id', groupId)
        .single();
      const creatorId = groupRow?.leader_id ?? null;

      const { data: prefsRows } = await supabase
        .from('user_preferences')
        .select('*')
        .in('user_id', memberIds);

      const combinedPrefs = combinePreferences(prefsRows ?? []);

      // max_prep_time: striktester Wert aus Ersteller-Prefs und Gruppen-Prefs
      const creatorPrefs = (prefsRows ?? []).find(
        (p: { user_id: string }) => p.user_id === creatorId,
      );
      combinedPrefs.max_prep_time = creatorPrefs?.max_prep_time ?? undefined;

      // Gruppen-Präferenzen (vom Leiter explizit gesetzt) als zusätzliche Einschränkungen
      const { data: groupPrefs } = await supabase
        .from('group_preferences')
        .select('*')
        .eq('group_id', groupId)
        .single();

      if (groupPrefs) {
        const boolKeys: (keyof typeof combinedPrefs)[] = [
          'vegan', 'vegetarian', 'pescetarian', 'low_carb', 'keto',
          'gluten_free', 'lactose_free', 'fructose_free', 'histamine_free',
          'diabetes_friendly', 'halal', 'kosher',
        ];
        for (const key of boolKeys) {
          if (groupPrefs[key]) (combinedPrefs as Record<string, unknown>)[key] = true;
        }
        if (combinedPrefs.vegan) delete combinedPrefs.vegetarian;
        if (groupPrefs.max_prep_time) {
          combinedPrefs.max_prep_time = combinedPrefs.max_prep_time
            ? Math.min(combinedPrefs.max_prep_time, groupPrefs.max_prep_time)
            : groupPrefs.max_prep_time;
        }
      }

      // 3. Bereits geswifte Rezepte des aktuellen Users in dieser Gruppe
      const { data: mySwipes } = await supabase
        .from('group_swipes')
        .select('recipe_id')
        .eq('group_id', groupId)
        .eq('user_id', user.id);
      const alreadySwiped = (mySwipes ?? []).map((s: { recipe_id: string }) => s.recipe_id);

      // 4. Likes der ANDEREN Mitglieder für Gewichtungs-Bonus
      const { data: otherLikes } = await supabase
        .from('group_swipes')
        .select('recipe_id')
        .eq('group_id', groupId)
        .eq('liked', true)
        .neq('user_id', user.id)
        .is('suspended_at', null);
      const likeBonus: Record<string, number> = {};
      for (const s of (otherLikes ?? []) as { recipe_id: string }[]) {
        likeBonus[s.recipe_id] = (likeBonus[s.recipe_id] ?? 0) + 1;
      }

      // 5. Rezepte laden
      let query = supabase.from('recipes').select('*');

      // Eigene Rezepte ausschließen
      query = query.or(`created_by.neq.${user.id},created_by.is.null`);

      // Bereits geswifte in dieser Gruppe ausschließen
      // not() braucht rohe PostgREST-Syntax mit Klammern, siehe useRecipes.ts:67
      if (alreadySwiped.length > 0) {
        query = query.not('id', 'in', `(${alreadySwiped.join(',')})`);
      }

      // Vom Aufrufer übergebene IDs ausschließen (z.B. eigene Favoriten)
      if (excludedIds.length > 0) {
        query = query.not('id', 'in', `(${excludedIds.join(',')})`);
      }

      // Kombinierte Diätpräferenzen anwenden
      if (combinedPrefs.vegan)             query = query.eq('vegan', true);
      if (combinedPrefs.vegetarian)        query = query.eq('vegetarian', true);
      if (combinedPrefs.pescetarian)       query = query.eq('pescetarian', true);
      if (combinedPrefs.low_carb)          query = query.eq('low_carb', true);
      if (combinedPrefs.keto)              query = query.eq('keto', true);
      if (combinedPrefs.gluten_free)       query = query.eq('gluten_free', true);
      if (combinedPrefs.lactose_free)      query = query.eq('lactose_free', true);
      if (combinedPrefs.fructose_free)     query = query.eq('fructose_free', true);
      if (combinedPrefs.histamine_free)    query = query.eq('histamine_free', true);
      if (combinedPrefs.diabetes_friendly) query = query.eq('diabetes_friendly', true);
      if (combinedPrefs.halal)             query = query.eq('halal', true);
      if (combinedPrefs.kosher)            query = query.eq('kosher', true);
      if (combinedPrefs.max_prep_time)     query = query.lte('prep_time', combinedPrefs.max_prep_time);

      const { data, error: queryError } = await query;
      if (queryError) throw queryError;

      const baseRecipes: Recipe[] = data ?? [];

      // 6. Persönliche Dislike-Gewichte des aktuellen Users
      const dislikeMap: Record<string, number> = {};
      if (baseRecipes.length > 0) {
        const { data: prefs } = await supabase
          .from('user_recipe_preferences')
          .select('recipe_id, dislike_count')
          .eq('user_id', user.id)
          .in('recipe_id', baseRecipes.map(r => r.id));
        (prefs ?? []).forEach((p: { recipe_id: string; dislike_count: number }) => {
          dislikeMap[p.recipe_id] = p.dislike_count;
        });
      }

      // 7. Gewichteter Shuffle:
      //    - Persönliches Gewicht: 1 / 2^dislikeCount  (oft abgelehnte Rezepte seltener)
      //    - Gruppen-Bonus: +50 % pro Mitglied das bereits geliked hat
      setRecipes(weightedShuffle(baseRecipes, r => {
        const personalWeight = 1 / Math.pow(2, dislikeMap[r.id] ?? 0);
        const groupBonus = 1 + (likeBonus[r.id] ?? 0) * 0.5;
        return personalWeight * groupBonus;
      }));
    } catch (err) {
      setError('Rezepte konnten nicht geladen werden');
      console.error(err);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, excludedKey]);

  useEffect(() => { load(); }, [load]);

  return { recipes, loading, error, reload: load };
};
