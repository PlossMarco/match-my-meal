import { useState } from 'react';
import { supabase } from '../lib/supabase';

export const useSwipe = (
  onHideRecipe: (recipeId: string) => Promise<void>,
  onLike?: (recipeId: string) => void,
) => {
  // Steuert ob der "Rezept ausblenden?" Dialog angezeigt wird
  const [showHidePrompt, setShowHidePrompt] = useState(false);
  // ID des Rezepts für das der Dialog gerade angezeigt wird
  const [promptRecipeId, setPromptRecipeId] = useState<string | null>(null);

  const handleSwipe = async (recipeId: string, direction: 'left' | 'right') => {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) return;

    // Hinweis: 'left' = gemocht, 'right' = nicht gemocht
    // Weil react-native-deck-swiper onSwipedRight und onSwipedLeft vertauscht hat
    // Vorhandenen Swipe entfernen (Unique-Constraint), dann neu einfügen
    await supabase.from('swipes').delete()
      .eq('user_id', user.id).eq('recipe_id', recipeId);

    const { error: swipeError } = await supabase
      .from('swipes').insert({ user_id: user.id, recipe_id: recipeId, direction });
    if (swipeError) {
      console.error('Swipe insert error:', swipeError.code, swipeError.message);
      return;
    }

    // Prüfen ob bereits ein Eintrag für dieses Rezept existiert
    const { data: existing } = await supabase
      .from('user_recipe_preferences')
      .select('*')
      .eq('user_id', user.id)
      .eq('recipe_id', recipeId)
      .single();

    if (direction === 'left') {
      // Gemocht – Context über neue Favoriten-ID informieren
      onLike?.(recipeId);
      // consecutive_dislikes zurücksetzen falls vorhanden
      if (existing) {
        await supabase
          .from('user_recipe_preferences')
          .update({ consecutive_dislikes: 0, updated_at: new Date() })
          .eq('user_id', user.id)
          .eq('recipe_id', recipeId);
      }
    } else {
      // Nicht gemocht – Zähler erhöhen
      if (existing) {
        const newConsecutive = existing.consecutive_dislikes + 1;
        const newTotal = existing.dislike_count + 1;

        await supabase
          .from('user_recipe_preferences')
          .update({
            dislike_count: newTotal,           // Gesamt-Dislikes
            consecutive_dislikes: newConsecutive, // Aufeinanderfolgende Dislikes
            updated_at: new Date(),
          })
          .eq('user_id', user.id)
          .eq('recipe_id', recipeId);

        // Nach 3 aufeinanderfolgenden Dislikes – Ausblenden Dialog anzeigen
        if (newConsecutive >= 3) {
          setPromptRecipeId(recipeId);
          setShowHidePrompt(true);
        }
      } else {
        // Erster Dislike für dieses Rezept – neuen Eintrag erstellen
        await supabase.from('user_recipe_preferences').insert({
          user_id: user.id,
          recipe_id: recipeId,
          dislike_count: 1,
          consecutive_dislikes: 1,
        });
      }
    }
  };

  // Rezept dauerhaft ausblenden – ruft onHideRecipe aus PreferencesContext auf
  // damit der globale State sofort aktualisiert wird
  const hideRecipe = async () => {
    if (!promptRecipeId) return;
    await onHideRecipe(promptRecipeId);
    setShowHidePrompt(false);
    setPromptRecipeId(null);
  };

  // Dialog schließen ohne das Rezept auszublenden
  const dismissPrompt = () => {
    setShowHidePrompt(false);
    setPromptRecipeId(null);
  };

  return { handleSwipe, showHidePrompt, hideRecipe, dismissPrompt };
};