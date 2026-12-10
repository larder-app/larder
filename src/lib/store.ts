import type { LarderData, Recipe } from './types'

const KEY = 'larder:data'

export const emptyData = (): LarderData => ({ version: 1, recipes: [] })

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
      notes: str(r.notes),
      favorite: r.favorite === true,
      createdAt: num(r.createdAt) ?? now,
      updatedAt: num(r.updatedAt) ?? now,
    }))
  return { version: 1, recipes }
}

/** Merge a backup into existing data. Same id: the newer edit wins. */
export function mergeData(current: LarderData, incoming: LarderData): LarderData {
  const byId = new Map(current.recipes.map((r) => [r.id, r]))
  for (const r of incoming.recipes) {
    const existing = byId.get(r.id)
    if (!existing || r.updatedAt > existing.updatedAt) byId.set(r.id, r)
  }
  return { version: 1, recipes: [...byId.values()] }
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
