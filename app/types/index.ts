// Zentrale TypeScript Interfaces für die gesamte App
// Spiegeln die Datenbankstruktur in Supabase wider

// Benutzer Präferenzen aus der user_preferences Tabelle
// Hinweis: Wird aktuell weniger genutzt da Preferences Interface
// in usePreferences.ts vollständiger ist
export interface UserPreferences {
  id: string;
  user_id: string;        // Referenz auf auth.users
  vegan: boolean;
  vegetarian: boolean;
  gluten_free: boolean;
  lactose_free: boolean;
  max_prep_time: number;  // In Minuten
}

// Rezept aus der recipes Tabelle
export interface Recipe {
  id: string;
  title: string;
  description?: string;   // Optional – nicht alle Rezepte haben eine Beschreibung
  image_url?: string;     // Optional – Bild noch nicht implementiert
  prep_time: number;      // Zubereitungszeit in Minuten
  servings: number;       // Anzahl Portionen
  vegan: boolean;
  vegetarian: boolean;
  gluten_free: boolean;
  lactose_free: boolean;
  can_be_vegan: boolean;  // True wenn alle nicht-veganen Zutaten vegane Alternativen haben
  is_user_recipe: boolean; // True wenn von einem User erstellt, False wenn von uns
  created_by?: string;     // user_id des Erstellers – nur bei User-Rezepten gesetzt
  created_at: string;
  ingredients?: Ingredient[]; // Optional – nur geladen wenn explizit angefordert
}

// Zutat eines Rezepts aus der ingredients Tabelle
export interface Ingredient {
  id: string;
  recipe_id: string;      // Referenz auf recipes
  name: string;
  amount?: number;        // Optional – manche Zutaten haben keine genaue Menge (z.B. "Salz")
  unit?: string;          // Optional – z.B. "g", "ml", "EL"
  is_vegan: boolean;      // Wichtig für die vegane Alternativ-Logik
  is_required: boolean;   // False = kann weggelassen werden
  sort_order: number;     // Reihenfolge der Zutaten in der Anzeige
  alternatives?: IngredientAlternative[]; // Optional – nur geladen wenn angefordert
}

// Alternative Zutat aus der ingredient_alternatives Tabelle
// Wird für die "aber vegan" Logik verwendet
export interface IngredientAlternative {
  id: string;
  ingredient_id: string;  // Referenz auf ingredients
  name: string;
  amount?: number;        // Kann sich von der Originalzutat unterscheiden (z.B. weniger Kokosöl als Butter)
  unit?: string;
  is_vegan: boolean;
  // Qualität der Substitution:
  // perfect = kein Unterschied im Ergebnis
  // good = minimaler Unterschied
  // acceptable = merklicher Unterschied aber akzeptabel
  adaptation_quality: 'perfect' | 'good' | 'acceptable';
  note?: string;          // Hinweis z.B. "verändert den Geschmack leicht"
}

// Swipe Eintrag aus der swipes Tabelle
// Hinweis: 'left' = gemocht, 'right' = nicht gemocht
// Wegen react-native-deck-swiper Bug sind die Richtungen in der DB vertauscht
export interface Swipe {
  id: string;
  user_id: string;        // Referenz auf auth.users
  recipe_id: string;      // Referenz auf recipes
  direction: 'left' | 'right';
  created_at: string;
}

// Typ Alias für Swipe Richtungen – wird in useSwipe und SwipeScreen verwendet
export type SwipeDirection = 'left' | 'right';