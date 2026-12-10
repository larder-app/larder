/**
 * TheMealDB (themealdb.com): a free recipe database. The free key "1" is meant for
 * personal projects like this one. No sign-up, no cost.
 */
import type { Recipe } from './types'
import { toLines } from './store'

const API = 'https://www.themealdb.com/api/json/v1/1'

export type MealSummary = { id: string; title: string; imageUrl: string }
export type Meal = MealSummary & {
  category: string
  area: string
  ingredients: string[]
  steps: string[]
  sourceUrl: string
}

type RawMeal = Record<string, string | null>

async function get(path: string): Promise<RawMeal[]> {
  let res: Response
  try {
    res = await fetch(`${API}/${path}`)
  } catch {
    throw new Error("Couldn't reach the recipe database. Check you're online and try again.")
  }
  if (!res.ok) throw new Error('The recipe database is having trouble right now. Try again in a minute.')
  const json = (await res.json()) as { meals: RawMeal[] | null | string }
  return Array.isArray(json.meals) ? json.meals : []
}

const s = (v: string | null | undefined) => (v ?? '').trim()

function toMeal(m: RawMeal): Meal {
  const ingredients: string[] = []
  for (let i = 1; i <= 20; i++) {
    const name = s(m[`strIngredient${i}`])
    if (!name) continue
    const measure = s(m[`strMeasure${i}`])
    ingredients.push(measure ? `${measure} ${name}` : name)
  }
  const steps = toLines(s(m.strInstructions).replace(/\r/g, ''))
    .filter((l) => !/^(step\s*)?\d+[.:)]?$/i.test(l)) // lines that are only "STEP 1" or "1."
    .map((l) => l.replace(/^step\s*\d+[.:)]?\s*/i, ''))
  return {
    id: s(m.idMeal),
    title: s(m.strMeal),
    imageUrl: s(m.strMealThumb),
    category: s(m.strCategory),
    area: s(m.strArea),
    ingredients,
    steps,
    sourceUrl: s(m.strSource) || `https://www.themealdb.com/meal/${s(m.idMeal)}`,
  }
}

export const searchMeals = async (query: string) => (await get(`search.php?s=${encodeURIComponent(query)}`)).map(toMeal)

export async function lookupMeal(id: string): Promise<Meal | null> {
  const [m] = await get(`lookup.php?i=${encodeURIComponent(id)}`)
  return m ? toMeal(m) : null
}

const summaries = (rows: RawMeal[]): MealSummary[] =>
  rows.map((m) => ({ id: s(m.idMeal), title: s(m.strMeal), imageUrl: s(m.strMealThumb) }))
export const byCategory = async (c: string) => summaries(await get(`filter.php?c=${encodeURIComponent(c)}`))
export const byIngredient = async (i: string) =>
  summaries(await get(`filter.php?i=${encodeURIComponent(i.trim().toLowerCase().replace(/\s+/g, '_'))}`))
export const byArea = async (a: string) => summaries(await get(`filter.php?a=${encodeURIComponent(a)}`))

/** Recipes from the database get a fixed id, so saving one twice doesn't make a copy. */
export const recipeIdFor = (meal: Meal | MealSummary) => `mealdb-${meal.id}`

export function mealToRecipe(meal: Meal): Recipe {
  const now = Date.now()
  return {
    id: recipeIdFor(meal),
    title: meal.title,
    servings: null,
    minutes: null,
    tags: [meal.category, meal.area]
      .map((t) => t.toLowerCase())
      .filter((t) => t && t !== 'unknown' && t !== 'miscellaneous'),
    ingredients: meal.ingredients,
    steps: meal.steps,
    sourceUrl: meal.sourceUrl,
    imageUrl: meal.imageUrl,
    nutrition: null,
    notes: '',
    favorite: false,
    createdAt: now,
    updatedAt: now,
  }
}

// ---- Weekly suggestions ----

export const DIETS = ['Anything', 'Vegetarian', 'Vegan', 'Pescatarian', 'No pork', 'No red meat'] as const
export type Diet = (typeof DIETS)[number]

/** Main-meal categories in the database. Desserts, sides and starters are left out of dinner ideas. */
const MAIN_CATEGORIES = ['Chicken', 'Beef', 'Pork', 'Lamb', 'Goat', 'Seafood', 'Pasta', 'Vegetarian', 'Vegan', 'Miscellaneous']

const ALLOWED: Record<Diet, string[]> = {
  Anything: MAIN_CATEGORIES,
  Vegetarian: ['Vegetarian', 'Vegan'],
  Vegan: ['Vegan'],
  Pescatarian: ['Vegetarian', 'Vegan', 'Seafood'],
  'No pork': MAIN_CATEGORIES.filter((c) => c !== 'Pork'),
  'No red meat': ['Chicken', 'Seafood', 'Pasta', 'Vegetarian', 'Vegan', 'Miscellaneous'],
}

/** "In the mood for" choices: a main ingredient (database category) or a cuisine (database area). */
export const MOODS: { label: string; category?: string; area?: string }[] = [
  { label: 'Chicken', category: 'Chicken' },
  { label: 'Beef', category: 'Beef' },
  { label: 'Pork', category: 'Pork' },
  { label: 'Lamb', category: 'Lamb' },
  { label: 'Fish & seafood', category: 'Seafood' },
  { label: 'Pasta', category: 'Pasta' },
  { label: 'Veggie', category: 'Vegetarian' },
  { label: 'Italian', area: 'Italian' },
  { label: 'Mexican', area: 'Mexican' },
  { label: 'Indian', area: 'Indian' },
  { label: 'Chinese', area: 'Chinese' },
  { label: 'Thai', area: 'Thai' },
  { label: 'Japanese', area: 'Japanese' },
  { label: 'American', area: 'American' },
  { label: 'British', area: 'British' },
  { label: 'French', area: 'French' },
  { label: 'Greek', area: 'Greek' },
  { label: 'Spanish', area: 'Spanish' },
]

export const ADVENTURE = ['Familiar', 'Some new things', 'Anything'] as const
export type Adventure = (typeof ADVENTURE)[number]
const FAMILIAR = ['American', 'British', 'Canadian', 'Italian', 'Mexican']
const SOME_NEW = [...FAMILIAR, 'Chinese', 'Indian', 'Japanese', 'Thai', 'Greek', 'Spanish', 'French', 'Irish', 'Unknown']

export const EFFORT = ['Easy', 'Normal', "Don't mind"] as const
export type Effort = (typeof EFFORT)[number]

export const TIMES = ['15', '30', '45', 'Any'] as const
export type Time = (typeof TIMES)[number]
export const GOALS = ['High protein', 'Low carb', 'Low calorie'] as const

export type WeekAnswers = {
  dinners: number
  /** Most minutes to cook (Spoonacular only). */
  time: Time
  /** Nutrition goals (Spoonacular only). */
  goals: string[]
  diet: Diet
  moods: string[]
  adventure: Adventure
  effort: Effort
  /** Ingredients to use up, e.g. "chicken breast". */
  useUp: string[]
  avoid: string[]
}

export const defaultAnswers = (dinners: number): WeekAnswers => ({
  dinners,
  time: 'Any',
  goals: [],
  diet: 'Anything',
  moods: [],
  adventure: 'Anything', // no cuisine limit unless you pick cuisines
  effort: "Don't mind",
  useUp: [],
  avoid: [],
})

/** Rough effort from the recipe itself, since the database has no cooking times. */
function effortOf(meal: Meal): Effort {
  const steps = meal.steps.join(' ').length
  if (meal.ingredients.length <= 9 && steps <= 1200) return 'Easy'
  if (meal.ingredients.length <= 13) return 'Normal'
  return "Don't mind"
}

// Ingredients that rule a recipe out for each diet, in case a recipe is filed under a looser category.
const DIET_BANNED: Partial<Record<Diet, RegExp>> = {
  Vegetarian: /\b(chicken|beef|pork|lamb|bacon|ham|sausage|mince|steak|fish|salmon|tuna|prawn|shrimp|anchov|chorizo|gelatin)/i,
  Vegan: /\b(chicken|beef|pork|lamb|bacon|ham|sausage|mince|steak|fish|salmon|tuna|prawn|shrimp|anchov|chorizo|egg|milk|butter|cheese|cream|yogh?urt|honey|gelatin|parmesan|mozzarella|cheddar|feta)/i,
  Pescatarian: /\b(chicken|beef|pork|lamb|bacon|ham|sausage|mince|steak|chorizo|turkey|duck)/i,
  'No pork': /\b(pork|bacon|ham|chorizo|pancetta|prosciutto|lard)\b/i,
  'No red meat': /\b(beef|pork|lamb|bacon|ham|steak|chorizo|mince|veal|goat|venison)/i,
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Find recipes that fit the week's answers. Looks up full recipes a few at a time so diet,
 * cuisine, effort and "avoid" can be checked against the real recipe.
 */
export async function suggestMeals(answers: WeekAnswers, count: number, skipIds: Set<string>): Promise<Meal[]> {
  const allowed = new Set(ALLOWED[answers.diet])
  const moods = MOODS.filter((m) => answers.moods.includes(m.label))
  const moodCats = moods.filter((m) => m.category && allowed.has(m.category)).map((m) => m.category!)
  const moodAreas = moods.filter((m) => m.area).map((m) => m.area!)
  // Cuisines picked in "mood" win over the adventurous answer.
  const areas = new Set(
    moodAreas.length ? moodAreas : answers.adventure === 'Familiar' ? FAMILIAR : answers.adventure === 'Some new things' ? SOME_NEW : []
  )
  const cats = moodCats.length ? moodCats : [...allowed]

  // Fetch lists. With both an ingredient and a cuisine picked, a recipe must match both
  // ("Chicken" + "Italian" = Italian chicken dishes), so start from the smaller side.
  const fromIngredients = (
    await Promise.all(answers.useUp.map((i) => byIngredient(i).catch(() => [] as MealSummary[])))
  ).flat()
  const lists = moodAreas.length && !moodCats.length ? moodAreas.map(byArea) : cats.map(byCategory)
  const rest = (await Promise.all(lists)).flat()

  const seen = new Set<string>()
  const fresh = (m: MealSummary) => {
    if (seen.has(m.id) || skipIds.has(recipeIdFor(m))) return false
    seen.add(m.id)
    return true
  }
  // Recipes that use up what you have come first.
  const candidates = [...shuffle(fromIngredients).filter(fresh), ...shuffle(rest).filter(fresh)]

  const banned = DIET_BANNED[answers.diet]
  const avoid = answers.avoid.map((a) => a.toLowerCase()).filter(Boolean)
  const catSet = new Set(cats)
  const picked: Meal[] = []
  for (let i = 0; i < candidates.length && picked.length < count && i < 96; i += 8) {
    const meals = await Promise.all(candidates.slice(i, i + 8).map((c) => lookupMeal(c.id).catch(() => null)))
    for (const meal of meals) {
      if (!meal || picked.length >= count) continue
      // Main meals only (no desserts or sides), matching the main-ingredient picks.
      if (!catSet.has(meal.category)) continue
      if (areas.size && !areas.has(meal.area)) continue
      if (answers.effort === 'Easy' && effortOf(meal) !== 'Easy') continue
      if (answers.effort === 'Normal' && effortOf(meal) === "Don't mind") continue
      const text = meal.ingredients.join(' ').toLowerCase()
      if (banned && banned.test(text)) continue
      if (avoid.some((a) => text.includes(a) || meal.title.toLowerCase().includes(a))) continue
      picked.push(meal)
    }
  }
  return picked
}
