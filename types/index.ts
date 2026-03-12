// types/index.ts

export interface Recipe {
  id: string;
  user_id: string;
  name: string;
  ingredients: string[];
  steps: string[];
  prep_time: string | null;
  image_url: string | null;
  source_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Populated via join
  category_ids?: string[];
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  emoji: string;
  recipe_count?: number;
  created_at: string;
}

export interface RecipeCategory {
  recipe_id: string;
  category_id: string;
}

export interface ExtractedRecipe {
  name: string;
  ingredients: string[];
  steps: string[];
  prep_time: string;
  suggested_categories: string[];
}
