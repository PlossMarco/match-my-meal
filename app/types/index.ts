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
  can_be_vegan: boolean;
  // Positive Nährwert-Eigenschaften (aus Zutaten berechnet)
  high_protein: boolean;
  high_fiber: boolean;
  anti_inflammatory: boolean;
  // Warnhinweise (aus Zutaten berechnet)
  high_sat_fat: boolean;
  high_sugar: boolean;
  high_sodium: boolean;
  ultra_processed: boolean;
  high_calorie: boolean;
  created_by?: string;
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
  is_vegan: boolean;
  // Nährwert-Flags – vom Admin in ingredient_suggestions gepflegt
  high_protein: boolean;
  high_fiber: boolean;
  anti_inflammatory: boolean;
  high_sat_fat: boolean;
  high_sugar: boolean;
  high_sodium: boolean;
  ultra_processed: boolean;
  high_calorie: boolean;
  is_required: boolean;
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

// Kochschritt aus der recipe_steps Tabelle
export interface RecipeStep {
  id: string;
  recipe_id: string;
  step_number: number;
  instruction: string;
  created_at: string;
}

// Benutzerprofil aus der profiles Tabelle
export interface Profile {
  id: string;        // entspricht auth.users.id
  username: string;
  created_at: string;
}

export interface Group {
  id: string;
  name: string;
  type: 'temporary' | 'permanent';
  invite_code: string;
  created_by: string;
  leader_id: string;
  selected_recipe_id?: string | null;
  archived_at?: string | null;
  created_at: string;
  members?: GroupMember[];
}

export interface GroupMember {
  group_id: string;
  user_id: string;
  joined_at: string;
  suspended_at?: string | null;
  username?: string;
}

// Gespeicherte Version eines Rezepts aus der recipe_versions Tabelle
export interface RecipeVersion {
  id: string;
  recipe_id: string;
  version_number: number;
  title: string;
  description?: string;
  prep_time: number;
  servings: number;
  vegan: boolean;
  can_be_vegan: boolean;
  score: number;
  created_at: string;
}

// Lagerbestand des Users aus der pantry_items Tabelle ("was habe ich zuhause")
export interface PantryItem {
  id: string;
  user_id: string;
  name: string;
  amount?: number;
  unit?: string;
  updated_at: string;
}

// Eintrag der Einkaufsliste aus der shopping_list_items Tabelle
export interface ShoppingListItem {
  id: string;
  user_id: string;
  name: string;
  amount?: number;
  unit?: string;
  recipe_id?: string;     // Optional – gesetzt wenn aus einem Rezept übernommen
  checked: boolean;
  created_at: string;
}