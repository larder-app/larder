/**
 * Import a recipe from any web page, no key needed. Almost every recipe site includes a
 * standard machine-readable copy of the recipe (schema.org "Recipe") for Google. A browser
 * page can't read other websites directly, so the page is fetched through a free public
 * relay; only the recipe link is sent. If that fails and a Spoonacular key is saved,
 * Spoonacular's importer is tried instead.
 */
import type { Nutrition, Recipe } from './types'
import { blankRecipe } from './store'
import { extractFromUrl, hasKey } from './spoonacular'

const RELAYS = [
  (u: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
  (u: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
]

async function fetchPage(url: string): Promise<string> {
  for (const relay of RELAYS) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 12000)
      const res = await fetch(relay(url), { signal: ctrl.signal })
      clearTimeout(timer)
      if (res.ok) {
        const html = await res.text()
        if (html.length > 500) return html
      }
    } catch {
      /* try the next relay */
    }
  }
  throw new Error('page unavailable')
}

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)
const typeIs = (v: Json, t: string) => (Array.isArray(v['@type']) ? v['@type'] : [v['@type']]).includes(t)

function findRecipe(node: unknown): Json | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n)
      if (r) return r
    }
    return null
  }
  if (!isObj(node)) return null
  if (typeIs(node, 'Recipe')) return node
  for (const key of ['@graph', 'mainEntity', 'itemListElement']) {
    const r = findRecipe(node[key])
    if (r) return r
  }
  return null
}

const decoder = document.createElement('textarea')
function text(v: unknown): string {
  if (typeof v !== 'string') return ''
  decoder.innerHTML = v.replace(/<[^>]+>/g, ' ')
  return decoder.value.replace(/\s+/g, ' ').trim()
}

function steps(v: unknown): string[] {
  if (typeof v === 'string') return text(v.replace(/<\/(p|li)>|<br\s*\/?>/gi, '\n')).split(/\n|(?<=\.)\s{2,}/).map((s) => s.trim()).filter(Boolean)
  if (Array.isArray(v)) return v.flatMap(steps)
  if (isObj(v)) {
    if (v.itemListElement) return steps(v.itemListElement) // a section of steps
    return [text(v.text) || text(v.name)].filter(Boolean)
  }
  return []
}

/** "PT1H30M" → 90 */
function minutes(v: unknown): number | null {
  if (typeof v !== 'string') return null
  const m = v.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/)
  if (!m) return null
  const total = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  return total > 0 ? total : null
}

function servings(v: unknown): number | null {
  const first = Array.isArray(v) ? v[0] : v
  const n = typeof first === 'number' ? first : parseInt(String(first ?? ''), 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

function image(v: unknown): string {
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return image(v[0])
  if (isObj(v)) return typeof v.url === 'string' ? v.url : ''
  return ''
}

function nutrition(v: unknown): Nutrition | null {
  if (!isObj(v)) return null
  const n = (k: string) => {
    const x = parseFloat(String(v[k] ?? ''))
    return Number.isFinite(x) ? x : null
  }
  const calories = n('calories'),
    protein = n('proteinContent'),
    carbs = n('carbohydrateContent'),
    fat = n('fatContent')
  return calories === null || protein === null || carbs === null || fat === null ? null : { calories, protein, carbs, fat }
}

const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map(text).filter(Boolean)

/** Pull the recipe out of a page's HTML, or null if the page doesn't include one. */
export function recipeFromHtml(html: string, url: string): Recipe | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    let data: unknown
    try {
      data = JSON.parse(script.textContent ?? '')
    } catch {
      continue
    }
    const r = findRecipe(data)
    if (!r) continue
    const ingredients = list(r.recipeIngredient ?? r.ingredients)
    if (!ingredients.length) continue
    return {
      ...blankRecipe(),
      title: text(r.name) || 'Imported recipe',
      servings: servings(r.recipeYield),
      minutes: minutes(r.totalTime) ?? ((minutes(r.prepTime) ?? 0) + (minutes(r.cookTime) ?? 0) || null),
      tags: [...new Set([...list(r.recipeCuisine), ...list(r.recipeCategory)].map((t) => t.toLowerCase()))].slice(0, 5),
      ingredients,
      steps: steps(r.recipeInstructions),
      sourceUrl: url,
      imageUrl: image(r.image),
      nutrition: nutrition(r.nutrition),
    }
  }
  return null
}

export async function importFromLink(url: string): Promise<Recipe> {
  let html = ''
  try {
    html = await fetchPage(url)
  } catch {
    /* fall through to Spoonacular or the error below */
  }
  const found = html ? recipeFromHtml(html, url) : null
  if (found) return found
  if (hasKey()) return extractFromUrl(url)
  throw new Error(
    html
      ? "Couldn't find a recipe on that page. Check the link goes to a single recipe, or type it in below."
      : "Couldn't open that page. Some sites block apps from reading them. Try again, or type it in below."
  )
}
