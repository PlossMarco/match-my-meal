export interface UserPreferences {
  id: string;
  user_id: string;
  vegan: boolean;
  vegetarian: boolean;
  gluten_free: boolean;
  lactose_free: boolean;
  max_prep_time: number;
}

export interface Recipe {
  id: string;
  title: string;
  description?: string;
  image_url?: string;
  prep_time: number;
  servings: number;
  vegan: boolean;
  vegetarian: boolean;
  gluten_free: boolean;
  lactose_free: boolean;
  can_be_vegan: boolean;
  is_user_recipe: boolean;
  created_at: string;
  ingredients?: Ingredient[];
}

export interface Ingredient {
  id: string;
  recipe_id: string;
  name: string;
  amount?: number;
  unit?: string;
  is_vegan: boolean;
  is_required: boolean;
  sort_order: number;
  alternatives?: IngredientAlternative[];
}

export interface IngredientAlternative {
  id: string;
  ingredient_id: string;
  name: string;
  amount?: number;
  unit?: string;
  is_vegan: boolean;
  adaptation_quality: 'perfect' | 'good' | 'acceptable';
  note?: string;
}

export interface Swipe {
  id: string;
  user_id: string;
  recipe_id: string;
  direction: 'left' | 'right';
  created_at: string;
}

export type SwipeDirection = 'left' | 'right';