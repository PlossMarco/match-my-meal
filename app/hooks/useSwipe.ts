import { useState } from 'react';
import { supabase } from '../lib/supabase';

export const useSwipe = () => {
  const [showHidePrompt, setShowHidePrompt] = useState(false);
  const [promptRecipeId, setPromptRecipeId] = useState<string | null>(null);

  const handleSwipe = async (recipeId: string, direction: 'left' | 'right') => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Swipe speichern
    await supabase.from('swipes').insert({
      user_id: user.id,
      recipe_id: recipeId,
      direction: direction,
    });

    // Präferenzen aktualisieren
    const { data: existing } = await supabase
      .from('user_recipe_preferences')
      .select('*')
      .eq('user_id', user.id)
      .eq('recipe_id', recipeId)
      .single();

    if (direction === 'right') {
      // Like – consecutive_dislikes zurücksetzen
      if (existing) {
        await supabase
          .from('user_recipe_preferences')
          .update({ consecutive_dislikes: 0, updated_at: new Date() })
          .eq('user_id', user.id)
          .eq('recipe_id', recipeId);
      }
    } else {
      // Dislike – Zähler erhöhen
      if (existing) {
        const newConsecutive = existing.consecutive_dislikes + 1;
        const newTotal = existing.dislike_count + 1;

        await supabase
          .from('user_recipe_preferences')
          .update({
            dislike_count: newTotal,
            consecutive_dislikes: newConsecutive,
            updated_at: new Date(),
          })
          .eq('user_id', user.id)
          .eq('recipe_id', recipeId);

        // Nach 3x in Folge – Frage anzeigen
        if (newConsecutive >= 3) {
          setPromptRecipeId(recipeId);
          setShowHidePrompt(true);
        }
      } else {
        // Erster Dislike – neuen Eintrag erstellen
        await supabase.from('user_recipe_preferences').insert({
          user_id: user.id,
          recipe_id: recipeId,
          dislike_count: 1,
          consecutive_dislikes: 1,
        });
      }
    }
  };

  const hideRecipe = async () => {
    if (!promptRecipeId) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from('user_recipe_preferences')
      .update({ hidden: true, updated_at: new Date() })
      .eq('user_id', user.id)
      .eq('recipe_id', promptRecipeId);

    setShowHidePrompt(false);
    setPromptRecipeId(null);
  };

  const dismissPrompt = () => {
    setShowHidePrompt(false);
    setPromptRecipeId(null);
  };

  return { handleSwipe, showHidePrompt, hideRecipe, dismissPrompt };
};