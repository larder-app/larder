/** One place for "recipes from online", whichever library is in use. */
import type { Recipe } from './types'
import { recipeBadges, type Badge } from './badges'
import * as mealdb from './mealdb'
import * as spoon from './spoonacular'

export type Idea = {
  /** The id the recipe gets in your box. */
  id: string
  title: string
  imageUrl: string
  subtitle: string
  badges: Badge[]
  source: { kind: 'mealdb'; meal: mealdb.Meal } | { kind: 'spoon'; recipe: spoon.SpoonRecipe }
}

const clean = (parts: (string | undefined | null | false)[]) => parts.filter((p) => p && p !== 'Unknown').join(' · ')

function fromMeal(meal: mealdb.Meal): Idea {
  return {
    id: mealdb.recipeIdFor(meal),
    title: meal.title,
    imageUrl: meal.imageUrl,
    subtitle: clean([meal.area, meal.category]),
    badges: [],
    source: { kind: 'mealdb', meal },
  }
}

function fromSpoon(r: spoon.SpoonRecipe): Idea {
  const nutrition = spoon.nutritionOf(r)
  return {
    id: spoon.recipeIdFor(r),
    title: r.title,
    imageUrl: r.image ?? '',
    subtitle: clean([r.readyInMinutes ? `${r.readyInMinutes} min` : '', r.cuisines?.[0], nutrition ? `${Math.round(nutrition.calories)} cal` : '']),
    badges: recipeBadges({ nutrition, minutes: r.readyInMinutes ?? null, tags: [] }),
    source: { kind: 'spoon', recipe: r },
  }
}

export const usingSpoonacular = spoon.hasKey

/**
 * Ask both libraries at once and put the results together: Spoonacular first (it has
 * nutrition and times), the free database's after. If one fails, the other still shows.
 */
async function combine(spoonCall: (() => Promise<Idea[]>) | null, freeCall: () => Promise<Idea[]>): Promise<Idea[]> {
  const [a, b] = await Promise.allSettled([spoonCall ? spoonCall() : Promise.resolve([]), freeCall()])
  if (a.status === 'rejected' && b.status === 'rejected') throw a.reason
  const lists = [a.status === 'fulfilled' ? a.value : [], b.status === 'fulfilled' ? b.value : []]
  const seen = new Set<string>()
  return lists.flat().filter((i) => {
    const k = i.title.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

export async function searchIdeas(query: string): Promise<Idea[]> {
  return combine(
    spoon.hasKey() ? async () => (await spoon.search(query)).map(fromSpoon) : null,
    async () => (await mealdb.searchMeals(query)).map(fromMeal)
  )
}

export async function suggestIdeas(answers: mealdb.WeekAnswers, count: number, skip: Set<string>, page: number): Promise<Idea[]> {
  if (!spoon.hasKey()) return (await mealdb.suggestMeals(answers, count, skip)).map(fromMeal)
  // The free database has no nutrition, so it can't help with nutrition goals.
  const freeHelps = answers.goals.length === 0
  const freeCount = freeHelps ? Math.max(2, Math.round(count / 3)) : 0
  const freeAnswers = { ...answers, effort: answers.time === '15' || answers.time === '30' ? ('Easy' as const) : answers.effort }
  const ideas = await combine(
    async () => (await spoon.suggest(answers, count - freeCount, skip, page)).map(fromSpoon),
    async () => (freeCount ? (await mealdb.suggestMeals(freeAnswers, freeCount, skip)).map(fromMeal) : [])
  )
  // Mix them so the free database's picks aren't all at the end.
  const s = ideas.filter((i) => i.source.kind === 'spoon')
  const f = ideas.filter((i) => i.source.kind === 'mealdb')
  const out: Idea[] = []
  while (s.length || f.length) {
    out.push(...s.splice(0, 3))
    if (f.length) out.push(f.shift()!)
  }
  return out
}

/** Turn picked ideas into full recipes for the box (one request for all Spoonacular picks). */
export async function toRecipes(ideas: Idea[]): Promise<Recipe[]> {
  const out: Recipe[] = []
  const spoonIds: number[] = []
  for (const i of ideas) {
    if (i.source.kind === 'mealdb') out.push(mealdb.mealToRecipe(i.source.meal))
    else spoonIds.push(i.source.recipe.id)
  }
  return [...out, ...(await spoon.fullRecipes(spoonIds))]
}
