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

export async function searchIdeas(query: string): Promise<Idea[]> {
  return spoon.hasKey() ? (await spoon.search(query)).map(fromSpoon) : (await mealdb.searchMeals(query)).map(fromMeal)
}

export async function suggestIdeas(answers: mealdb.WeekAnswers, count: number, skip: Set<string>, page: number): Promise<Idea[]> {
  return spoon.hasKey()
    ? (await spoon.suggest(answers, count, skip, page)).map(fromSpoon)
    : (await mealdb.suggestMeals(answers, count, skip)).map(fromMeal)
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
