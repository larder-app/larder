export type Nutrition = { calories: number; protein: number; carbs: number; fat: number }

export type Recipe = {
  id: string
  title: string
  servings: number | null
  minutes: number | null
  tags: string[]
  /** One ingredient per line, e.g. "2 tbsp olive oil". */
  ingredients: string[]
  /** One step per line. */
  steps: string[]
  sourceUrl: string
  /** Photo, for recipes found online. Empty for your own. */
  imageUrl: string
  /** Per serving, for recipes from Spoonacular. null when unknown. */
  nutrition: Nutrition | null
  notes: string
  favorite: boolean
  createdAt: number
  updatedAt: number
}

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type Meal = (typeof MEALS)[number]

/** One slot in the weekly plan: a recipe, or a free-text note like "Leftovers" or "Eat out". */
export type PlanEntry = {
  id: string
  /** Local calendar date, "YYYY-MM-DD". */
  date: string
  meal: Meal
  recipeId: string | null
  note: string
  /** How many people this is cooked for. null means the recipe's own servings. Used to scale the grocery list. */
  servings: number | null
  updatedAt: number
}

/** Something on the shopping list that isn't from a recipe, like "toilet roll". */
export type ExtraItem = { id: string; text: string; checked: boolean; updatedAt: number }

export type Shopping = {
  /** Ticked grocery items, by week ("YYYY-MM-DD" of the Monday) → item keys. */
  checked: Record<string, string[]>
  extras: ExtraItem[]
}

/** Something you usually have at home. Left off the shopping list unless it's running low. */
export type PantryItem = { id: string; name: string; low: boolean; updatedAt: number }

export type LarderData = {
  version: 4
  recipes: Recipe[]
  plan: PlanEntry[]
  shopping: Shopping
  pantry: PantryItem[]
}
