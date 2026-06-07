import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe, RecipeVersion } from '../types';
import { Preferences } from './usePreferences';
import { VersionDisplay } from '../lib/SettingsContext';

// Efraimidis-Spirakis weighted shuffle:
// Jedes Item bekommt key = random^(1/weight). Höheres Gewicht → tendentiell höherer Key → erscheint früher.
const weightedShuffle = (items: Recipe[], getWeight: (r: Recipe) => number): Recipe[] =>
  items
    .map(item => ({ item, key: Math.random() ** (1 / Math.max(getWeight(item), 0.001)) }))
    .sort((a, b) => b.key - a.key)
    .map(({ item }) => item);

const mergeVersion = (base: Recipe, v: RecipeVersion): Recipe => ({
  ...base,
  title: v.title,
  description: v.description,
  prep_time: v.prep_time,
  servings: v.servings,
  vegan: v.vegan,
  can_be_vegan: v.can_be_vegan,
});

export const useRecipes = (
  preferences?: Preferences,
  hiddenRecipeIds: string[] = [],
  versionDisplay: VersionDisplay = 'best',
) => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecipes = async (isReload = false) => {
    try {
      if (!isReload) setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();

      // Basisabfrage – ohne feste Sortierung, da wir gewichtet shufflen
      let query = supabase
        .from('recipes')
        .select('*');

      // Eigene Rezepte ausblenden – im Gruppen-Algorithmus später als implizites Like behandeln
      // WICHTIG: neq() schließt auch NULL-Zeilen aus (SQL: NULL != id = NULL, nicht TRUE)
      // Daher explizit: created_by != user.id ODER created_by IS NULL
      if (user) {
        query = query.or(`created_by.neq.${user.id},created_by.is.null`);
      }

      if (hiddenRecipeIds.length > 0) {
        query = query.not('id', 'in', `(${hiddenRecipeIds.join(',')})`);
      }

      if (preferences) {
        if (preferences.vegan) query = query.eq('vegan', true);
        if (preferences.vegetarian) query = query.eq('vegetarian', true);
        if (preferences.pescetarian) query = query.eq('pescetarian', true);
        if (preferences.low_carb) query = query.eq('low_carb', true);
        if (preferences.keto) query = query.eq('keto', true);
        if (preferences.gluten_free) query = query.eq('gluten_free', true);
        if (preferences.lactose_free) query = query.eq('lactose_free', true);
        if (preferences.fructose_free) query = query.eq('fructose_free', true);
        if (preferences.histamine_free) query = query.eq('histamine_free', true);
        if (preferences.diabetes_friendly) query = query.eq('diabetes_friendly', true);
        if (preferences.halal) query = query.eq('halal', true);
        if (preferences.kosher) query = query.eq('kosher', true);
        if (preferences.max_prep_time) query = query.lte('prep_time', preferences.max_prep_time);
      }

      const { data, error } = await query;
      if (error) throw error;

      const baseRecipes: Recipe[] = data || [];

      // Versionen laden und Karten basierend auf versionDisplay zusammenstellen
      let recipes: Recipe[] = baseRecipes;
      if (baseRecipes.length > 0) {
        const { data: versionsData } = await supabase
          .from('recipe_versions')
          .select('*')
          .in('recipe_id', baseRecipes.map(r => r.id));

        const versionsByRecipe = new Map<string, RecipeVersion[]>();
        (versionsData ?? []).forEach((v: RecipeVersion) => {
          const list = versionsByRecipe.get(v.recipe_id) ?? [];
          list.push(v);
          versionsByRecipe.set(v.recipe_id, list);
        });

        recipes = [];
        for (const recipe of baseRecipes) {
          const versions = (versionsByRecipe.get(recipe.id) ?? [])
            .sort((a, b) => {
              if (b.score !== a.score) return b.score - a.score;
              return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
            });

          if (versions.length < 2) {
            recipes.push(recipe);
          } else if (versionDisplay === 'all') {
            versions.forEach(v => recipes.push(mergeVersion(recipe, v)));
          } else if (versionDisplay === 'random') {
            const picked = versions[Math.floor(Math.random() * versions.length)];
            recipes.push(mergeVersion(recipe, picked));
          } else {
            // 'best': erste nach score+date Sortierung
            recipes.push(mergeVersion(recipe, versions[0]));
          }
        }
      }

      // Dislike-Zähler laden um Gewichte zu berechnen
      // Nur Einträge für die aktuell gefetchten Rezepte – kein full-table-scan
      const dislikeMap: Record<string, number> = {};
      if (user && recipes.length > 0) {
        const { data: prefs } = await supabase
          .from('user_recipe_preferences')
          .select('recipe_id, dislike_count')
          .eq('user_id', user.id)
          .in('recipe_id', recipes.map(r => r.id));
        prefs?.forEach((p: any) => { dislikeMap[p.recipe_id] = p.dislike_count; });
      }

      // Gewicht: 1 / 2^dislike_count → 0 Dislikes = 1.0, 1 = 0.5, 2 = 0.25, …
      setRecipes(weightedShuffle(recipes, r => 1 / Math.pow(2, dislikeMap[r.id] ?? 0)));
    } catch (err) {
      setError('Rezepte konnten nicht geladen werden');
      console.error(err);
    } finally {
      if (!isReload) setLoading(false);
    }
  };

  // Rezepte neu laden wenn sich Präferenzen oder ausgeblendete Rezepte ändern
  // Jede Präferenz einzeln als Dependency damit React Änderungen erkennt
  // (Objekte direkt als Dependency würden immer als "neu" gelten)
  useEffect(() => {
    loadRecipes();
  }, [
    preferences?.vegan,
    preferences?.vegetarian,
    preferences?.pescetarian,
    preferences?.gluten_free,
    preferences?.lactose_free,
    preferences?.low_carb,
    preferences?.keto,
    preferences?.fructose_free,
    preferences?.histamine_free,
    preferences?.diabetes_friendly,
    preferences?.halal,
    preferences?.kosher,
    preferences?.max_prep_time,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    hiddenRecipeIds.join(','), // join statt Array direkt – Array-Referenz wäre immer "neu"
  ]);

  // reload wird im SwipeScreen aufgerufen wenn alle Karten geswiped wurden
  return { recipes, loading, error, reload: loadRecipes };
};