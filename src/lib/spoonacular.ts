/**
 * Spoonacular (spoonacular.com/food-api): a large recipe library with cooking times and nutrition.
 * The free plan gives 50 "points" a day; a search costs about 1 to 3. Each person uses their own
 * free key, which is saved on their phone only.
 */
import type { Nutrition, Recipe } from './types'
import type { WeekAnswers } from './mealdb'
import { toLines } from './store'

const API = 'https://api.spoonacular.com'
const KEY = 'larder:spoonacularKey'

export const getKey = () => localStorage.getItem(KEY)?.trim() || ''
export const setKey = (k: string) => (k.trim() ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY))
export const hasKey = () => getKey() !== ''

type Nutrient = { name: string; amount: number }
export type SpoonRecipe = {
  id: number
  title: string
  image?: string
  readyInMinutes?: number
  servings?: number
  sourceUrl?: string
  cuisines?: string[]
  diets?: string[]
  nutrition?: { nutrients?: Nutrient[] }
  extendedIngredients?: { original?: string }[]
  analyzedInstructions?: { steps?: { step?: string }[] }[]
  instructions?: string | null
}

async function get<T>(path: string, params: Record<string, string | number | boolean | undefined>): Promise<T> {
  const key = getKey()
  if (!key) throw new Error('Add your Spoonacular key in Settings first.')
  const q = new URLSearchParams({ apiKey: key })
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
  let res: Response
  try {
    res = await fetch(`${API}${path}?${q}`)
  } catch {
    throw new Error("Couldn't reach Spoonacular. Check you're online and try again.")
  }
  if (res.status === 401) throw new Error("Spoonacular didn't accept your key. Check it in Settings.")
  if (res.status === 402)
    throw new Error("Today's free Spoonacular allowance is used up. It resets at 6 PM Central time.")
  if (!res.ok) throw new Error('Spoonacular is having trouble right now. Try again in a minute.')
  return (await res.json()) as T
}

export const recipeIdFor = (r: { id: number }) => `spoon-${r.id}`

export function nutritionOf(r: SpoonRecipe): Nutrition | null {
  const list = r.nutrition?.nutrients
  if (!list?.length) return null
  const find = (name: string) => list.find((n) => n.name === name)?.amount
  const calories = find('Calories'),
    protein = find('Protein'),
    carbs = find('Carbohydrates'),
    fat = find('Fat')
  if (calories === undefined || protein === undefined || carbs === undefined || fat === undefined) return null
  return { calories, protein, carbs, fat }
}

export function toRecipe(r: SpoonRecipe): Recipe {
  const now = Date.now()
  let steps = (r.analyzedInstructions ?? []).flatMap((a) => a.steps ?? []).map((s) => (s.step ?? '').trim()).filter(Boolean)
  if (!steps.length && r.instructions) steps = toLines(r.instructions.replace(/<\/(li|p)>/g, '\n').replace(/<[^>]+>/g, ''))
  return {
    id: recipeIdFor(r),
    title: r.title,
    servings: r.servings ?? null,
    minutes: r.readyInMinutes ?? null,
    tags: [...new Set([...(r.cuisines ?? []), ...(r.diets ?? [])].map((t) => t.toLowerCase()))].slice(0, 5),
    ingredients: (r.extendedIngredients ?? []).map((i) => (i.original ?? '').trim()).filter(Boolean),
    steps,
    sourceUrl: r.sourceUrl ?? '',
    imageUrl: r.image ?? '',
    nutrition: nutritionOf(r),
    notes: '',
    favorite: false,
    createdAt: now,
    updatedAt: now,
  }
}

type SearchResult = { results: SpoonRecipe[]; totalResults: number }

const BASE = {
  type: 'main course',
  addRecipeNutrition: true, // also adds cooking time and servings
  instructionsRequired: true,
}

export async function search(query: string, number = 10): Promise<SpoonRecipe[]> {
  const res = await get<SearchResult>('/recipes/complexSearch', { ...BASE, type: undefined, query, number, sort: 'popularity' })
  return res.results
}

/** Full recipes (ingredients and steps) for the ones you picked. */
export async function fullRecipes(ids: number[]): Promise<Recipe[]> {
  if (!ids.length) return []
  const list = await get<SpoonRecipe[]>('/recipes/informationBulk', { ids: ids.join(','), includeNutrition: true })
  return list.map(toRecipe)
}

const FAMILIAR = ['American', 'Italian', 'Mexican', 'Southern', 'Cajun', 'British', 'Mediterranean']
const SOME_NEW = [...FAMILIAR, 'Chinese', 'Indian', 'Thai', 'Japanese', 'Greek', 'French', 'Spanish', 'Korean', 'Middle Eastern', 'Vietnamese', 'Latin American']

// "Mood" picks: main ingredients become separate searches; cuisines go in one cuisine list.
const MOOD_QUERY: Record<string, Record<string, string>> = {
  Chicken: { query: 'chicken' },
  Beef: { query: 'beef' },
  Pork: { query: 'pork' },
  Lamb: { query: 'lamb' },
  'Fish & seafood': { query: 'fish' },
  Pasta: { query: 'pasta' },
  Veggie: { diet: 'vegetarian' },
}

const DIET_PARAMS: Record<string, { diet?: string; exclude?: string }> = {
  Anything: {},
  Vegetarian: { diet: 'vegetarian' },
  Vegan: { diet: 'vegan' },
  Pescatarian: { diet: 'pescetarian' },
  'No pork': { exclude: 'pork,bacon,ham,sausage,chorizo,prosciutto' },
  'No red meat': { exclude: 'beef,pork,lamb,bacon,ham,steak,veal,chorizo' },
}

/** Weekly ideas that fit the answers. page = 0 for the first set, 1 for "more ideas", and so on. */
export async function suggest(answers: WeekAnswers, count: number, skip: Set<string>, page: number): Promise<SpoonRecipe[]> {
  const diet = DIET_PARAMS[answers.diet] ?? {}
  const moodCuisines = answers.moods.filter((m) => !MOOD_QUERY[m])
  const cuisines = moodCuisines.length
    ? moodCuisines
    : answers.adventure === 'Familiar'
      ? FAMILIAR
      : answers.adventure === 'Some new things'
        ? SOME_NEW
        : []
  const common = {
    ...BASE,
    sort: 'popularity',
    cuisine: cuisines.join(','),
    diet: diet.diet,
    excludeIngredients: [diet.exclude, ...answers.avoid].filter(Boolean).join(','),
    maxReadyTime: answers.time === 'Any' ? undefined : Number(answers.time),
    minProtein: answers.goals.includes('High protein') ? 30 : undefined,
    maxCarbs: answers.goals.includes('Low carb') ? 20 : undefined,
    maxCalories: answers.goals.includes('Low calorie') ? 500 : undefined,
  }
  const moodSearches = answers.moods.filter((m) => MOOD_QUERY[m]).slice(0, 3)
  const searches = moodSearches.length ? moodSearches.map((m) => MOOD_QUERY[m]) : [{}]
  const each = Math.ceil(count / searches.length) + 2
  const calls = searches.map((extra) =>
    get<SearchResult>('/recipes/complexSearch', {
      ...common,
      ...extra,
      diet: extra.diet ?? common.diet,
      number: each,
      offset: page * each,
    })
  )
  if (answers.useUp.length && page === 0) {
    calls.unshift(
      get<SearchResult>('/recipes/complexSearch', {
        ...common,
        includeIngredients: answers.useUp.join(','),
        sort: 'max-used-ingredients',
        number: 4,
      })
    )
  }
  const lists = (await Promise.all(calls)).map((r) => r.results)
  // Take turns from each list so one main ingredient doesn't crowd out the rest.
  const out: SpoonRecipe[] = []
  const seen = new Set<string>()
  for (let i = 0; out.length < count && lists.some((l) => l.length > i); i++) {
    for (const l of lists) {
      const r = l[i]
      if (!r || out.length >= count) continue
      const id = recipeIdFor(r)
      if (seen.has(id) || skip.has(id)) continue
      seen.add(id)
      out.push(r)
    }
  }
  return out
}

/** Read a recipe from any recipe web page (ingredients, steps, time, nutrition). About 1 point. */
export async function extractFromUrl(url: string): Promise<Recipe> {
  const r = await get<SpoonRecipe>('/recipes/extract', { url, includeNutrition: true })
  if (!r?.title || !(r.extendedIngredients ?? []).length)
    throw new Error("Couldn't find a recipe on that page. Check the link goes to a single recipe.")
  const recipe = toRecipe(r)
  return { ...recipe, sourceUrl: recipe.sourceUrl || url }
}

/** Check a key with the smallest possible request. */
export async function testKey(): Promise<void> {
  await get<SearchResult>('/recipes/complexSearch', { query: 'pasta', number: 1 })
}
