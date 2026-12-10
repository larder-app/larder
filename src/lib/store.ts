import { MEALS, type LarderData, type Meal, type PlanEntry, type PantryItem, type Recipe, type Shopping } from './types'
import { isDateKey } from './dates'

const KEY = 'larder:data'

export const emptyData = (): LarderData => ({ version: 4, recipes: [], plan: [], shopping: { checked: {}, extras: [] }, pantry: [] })

export function load(): LarderData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyData()
    return parseData(JSON.parse(raw))
  } catch {
    return emptyData()
  }
}

export function save(data: LarderData) {
  localStorage.setItem(KEY, JSON.stringify(data))
}

/** Ask the browser not to clear our data when space runs low. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const strList = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []

function parseNutrition(v: unknown): Recipe['nutrition'] {
  if (!v || typeof v !== 'object') return null
  const n = v as Record<string, unknown>
  const c = num(n.calories), p = num(n.protein), cb = num(n.carbs), f = num(n.fat)
  return c === null || p === null || cb === null || f === null ? null : { calories: c, protein: p, carbs: cb, fat: f }
}

/** Validate data from storage or an imported backup file. Throws if it isn't Larder data. */
export function parseData(input: unknown): LarderData {
  if (!input || typeof input !== 'object' || !Array.isArray((input as LarderData).recipes)) {
    throw new Error('This file is not a Larder backup.')
  }
  const now = Date.now()
  const recipes: Recipe[] = (input as { recipes: unknown[] }).recipes
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .map((r) => ({
      id: str(r.id) || newId(),
      title: str(r.title).trim() || 'Untitled recipe',
      servings: num(r.servings),
      minutes: num(r.minutes),
      tags: strList(r.tags).map((t) => t.trim().toLowerCase()),
      ingredients: strList(r.ingredients),
      steps: strList(r.steps),
      sourceUrl: str(r.sourceUrl),
      imageUrl: str(r.imageUrl),
      nutrition: parseNutrition(r.nutrition),
      notes: str(r.notes),
      favorite: r.favorite === true,
      createdAt: num(r.createdAt) ?? now,
      updatedAt: num(r.updatedAt) ?? now,
    }))
  const recipeIds = new Set(recipes.map((r) => r.id))
  const rawPlan = (input as { plan?: unknown }).plan
  const plan: PlanEntry[] = (Array.isArray(rawPlan) ? rawPlan : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object')
    .filter((e) => isDateKey(e.date))
    .map((e) => ({
      id: str(e.id) || newId(),
      date: e.date as string,
      meal: (MEALS as readonly unknown[]).includes(e.meal) ? (e.meal as Meal) : 'dinner',
      recipeId: str(e.recipeId) || null,
      note: str(e.note),
      servings: num(e.servings),
      updatedAt: num(e.updatedAt) ?? now,
    }))
    // Older backups (recipes only) simply have no plan. Drop slots pointing at recipes we don't have.
    .filter((e) => (e.recipeId ? recipeIds.has(e.recipeId) : e.note.trim() !== ''))
  const rawPantry = (input as { pantry?: unknown }).pantry
  const pantry: PantryItem[] = (Array.isArray(rawPantry) ? rawPantry : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object' && str(e.name).trim() !== '')
    .map((e) => ({ id: str(e.id) || newId(), name: str(e.name).trim(), low: e.low === true, updatedAt: num(e.updatedAt) ?? now }))
  return { version: 4, recipes, plan, shopping: parseShopping((input as { shopping?: unknown }).shopping), pantry }
}

function parseShopping(input: unknown): Shopping {
  const s = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const checked: Record<string, string[]> = {}
  if (s.checked && typeof s.checked === 'object') {
    for (const [week, keys] of Object.entries(s.checked as Record<string, unknown>)) {
      if (isDateKey(week)) checked[week] = strList(keys)
    }
  }
  const extras = (Array.isArray(s.extras) ? s.extras : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object' && str(e.text).trim() !== '')
    .map((e) => ({ id: str(e.id) || newId(), text: str(e.text).trim(), checked: e.checked === true, updatedAt: num(e.updatedAt) ?? Date.now() }))
  return { checked, extras }
}

/** Merge a backup into existing data. Same id: the newer edit wins. */
export function mergeData(current: LarderData, incoming: LarderData): LarderData {
  const byId = new Map(current.recipes.map((r) => [r.id, r]))
  for (const r of incoming.recipes) {
    const existing = byId.get(r.id)
    if (!existing || r.updatedAt > existing.updatedAt) byId.set(r.id, r)
  }
  const planById = new Map(current.plan.map((e) => [e.id, e]))
  for (const e of incoming.plan) {
    const existing = planById.get(e.id)
    if (!existing || e.updatedAt > existing.updatedAt) planById.set(e.id, e)
  }
  const checked = { ...current.shopping.checked }
  for (const [week, keys] of Object.entries(incoming.shopping.checked)) {
    checked[week] = [...new Set([...(checked[week] ?? []), ...keys])]
  }
  const extrasById = new Map(current.shopping.extras.map((e) => [e.id, e]))
  for (const e of incoming.shopping.extras) {
    const existing = extrasById.get(e.id)
    if (!existing || e.updatedAt > existing.updatedAt) extrasById.set(e.id, e)
  }
  const pantryById = new Map(current.pantry.map((e) => [e.id, e]))
  for (const e of incoming.pantry) {
    const existing = pantryById.get(e.id)
    if (!existing || e.updatedAt > existing.updatedAt) pantryById.set(e.id, e)
  }
  return {
    version: 4,
    pantry: [...pantryById.values()],
    recipes: [...byId.values()],
    plan: [...planById.values()],
    shopping: { checked, extras: [...extrasById.values()] },
  }
}

export function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export function blankRecipe(): Recipe {
  const now = Date.now()
  return {
    id: newId(),
    title: '',
    servings: null,
    minutes: null,
    tags: [],
    ingredients: [],
    steps: [],
    sourceUrl: '',
    imageUrl: '',
    nutrition: null,
    notes: '',
    favorite: false,
    createdAt: now,
    updatedAt: now,
  }
}

/** Lines of a textarea to a clean list: trims, drops blanks and leading bullets or step numbers. */
export function toLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim().replace(/^([-*•]|\d+[.)])\s+/, ''))
    .filter(Boolean)
}

export function toTags(text: string): string[] {
  return [...new Set(text.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))]
}
