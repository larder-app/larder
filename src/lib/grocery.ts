import type { PantryItem, PlanEntry, Recipe } from './types'

/** One ingredient line, split into amount, unit and name. "2 tbsp olive oil" → 2, tbsp, olive oil. */
export type ParsedIngredient = { qty: number | null; unit: string; name: string }

export type GroceryItem = {
  /** Stable key used to remember ticks. */
  key: string
  name: string
  /** e.g. "1.5 kg", "3", "2 tbsp + 1 tin" or "" when no amount was given. */
  amount: string
  aisle: Aisle
  recipes: string[]
}

export const AISLES = [
  'Fruit & veg',
  'Meat & fish',
  'Dairy & eggs',
  'Bakery',
  'Tins & jars',
  'Pasta, rice & grains',
  'Baking',
  'Herbs, spices & sauces',
  'Frozen',
  'Drinks',
  'Other',
] as const
export type Aisle = (typeof AISLES)[number]

const FRACTIONS: Record<string, number> = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125 }

// Unit spellings → one name. Weight and volume also carry a size so grams and kilos add up.
const UNITS: Record<string, { unit: string; kind?: 'g' | 'ml'; factor?: number }> = {}
const addUnit = (names: string[], unit: string, kind?: 'g' | 'ml', factor?: number) =>
  names.forEach((n) => (UNITS[n] = { unit, kind, factor }))
addUnit(['g', 'gram', 'grams', 'gr'], 'g', 'g', 1)
addUnit(['kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms'], 'g', 'g', 1000)
addUnit(['oz', 'ounce', 'ounces'], 'oz')
addUnit(['lb', 'lbs', 'pound', 'pounds'], 'lb')
addUnit(['ml', 'millilitre', 'millilitres', 'milliliter', 'milliliters'], 'ml', 'ml', 1)
addUnit(['l', 'litre', 'litres', 'liter', 'liters'], 'ml', 'ml', 1000)
addUnit(['tsp', 'teaspoon', 'teaspoons', 'tsps'], 'tsp')
addUnit(['tbsp', 'tablespoon', 'tablespoons', 'tbsps', 'tbs', 'tbl'], 'tbsp')
addUnit(['cup', 'cups'], 'cup')
addUnit(['clove', 'cloves'], 'clove')
addUnit(['can', 'cans', 'tin', 'tins'], 'tin')
addUnit(['jar', 'jars'], 'jar')
addUnit(['pack', 'packs', 'packet', 'packets', 'pkg'], 'pack')
addUnit(['bunch', 'bunches'], 'bunch')
addUnit(['pinch', 'pinches'], 'pinch')
addUnit(['handful', 'handfuls'], 'handful')
addUnit(['slice', 'slices'], 'slice')
addUnit(['bag', 'bags'], 'bag')
addUnit(['bottle', 'bottles'], 'bottle')
addUnit(['stick', 'sticks'], 'stick')
addUnit(['head', 'heads'], 'head')
addUnit(['sprig', 'sprigs'], 'sprig')

function parseNumber(s: string): number | null {
  s = s.trim()
  if (FRACTIONS[s] !== undefined) return FRACTIONS[s]
  const mixedUnicode = s.match(/^(\d+)([½⅓⅔¼¾⅛])$/)
  if (mixedUnicode) return Number(mixedUnicode[1]) + FRACTIONS[mixedUnicode[2]]
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/)
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const frac = s.match(/^(\d+)\/(\d+)$/)
  if (frac) return Number(frac[1]) / Number(frac[2])
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const NUM = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d+[½⅓⅔¼¾⅛]|\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅛]`

export function parseIngredient(line: string): ParsedIngredient {
  let rest = line.trim().replace(/\s+/g, ' ')
  let qty: number | null = null
  // Amount, or a range like "2-3" (use the larger, so there's enough).
  const m = rest.match(new RegExp(`^(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?`))
  if (m) {
    qty = parseNumber(m[2] ?? m[1])
    rest = rest.slice(m[0].length).trim()
  }
  let unit = ''
  const u = rest.match(/^([a-zA-Z]+)\.?(?=\s|$)/)
  if (qty !== null && u && UNITS[u[1].toLowerCase()]) {
    const def = UNITS[u[1].toLowerCase()]
    unit = def.unit
    if (def.factor) qty *= def.factor
    rest = rest.slice(u[0].length).trim()
  } else if (qty !== null) {
    // "500g chicken" with no space
    const stuck = line.trim().match(new RegExp(`^(?:${NUM})\\s*([a-zA-Z]+)\\b`))
    if (stuck && UNITS[stuck[1].toLowerCase()] && rest.toLowerCase().startsWith(stuck[1].toLowerCase())) {
      const def = UNITS[stuck[1].toLowerCase()]
      unit = def.unit
      if (def.factor) qty *= def.factor
      rest = rest.slice(stuck[1].length).trim()
    }
  }
  let name = rest
    .replace(/^\(.*?\)\s*/, '') // "(400g)" after "1 tin"
    .replace(/^of\s+/i, '')
    .replace(/\s*\(.*?\)\s*/g, ' ') // drop notes in brackets
    .split(/,| - /)[0] // drop "finely chopped" after a comma
    .replace(/\b(to taste|optional)\b/gi, '')
    .trim()
    .toLowerCase()
  if (!name) name = line.trim().toLowerCase()
  // "3 garlic cloves" → 3 clove, garlic
  const tail = name.match(/^(.+) (cloves?)$/)
  if (qty !== null && !unit && tail) {
    unit = 'clove'
    name = tail[1]
  }
  return { qty, unit, name }
}

/** Key for matching "onions" with "onion" and "tomatoes" with "tomato". */
export function singular(name: string): string {
  return name
    .split(' ')
    .map((w, i, all) => {
      if (i !== all.length - 1 || w.length <= 3) return w
      if (/oes$/.test(w)) return w.slice(0, -2)
      if (/ies$/.test(w)) return w.slice(0, -3) + 'y'
      if (/(ss|us|is)$/.test(w)) return w
      if (/s$/.test(w)) return w.slice(0, -1)
      return w
    })
    .join(' ')
}

const AISLE_WORDS: [Aisle, string[]][] = [
  ['Frozen', ['frozen', 'ice cream', 'peas']],
  ['Tins & jars', ['tinned', 'canned', 'chopped tomato', 'passata', 'coconut milk', 'kidney bean', 'chickpea', 'black bean', 'baked bean', 'tuna', 'tomato puree', 'tomato paste', 'pasta sauce', 'curry paste', 'stock', 'broth', 'jam', 'peanut butter', 'pesto', 'olives']],
  ['Herbs, spices & sauces', ['salt', 'pepper', 'cumin', 'paprika', 'turmeric', 'cinnamon', 'chilli powder', 'chili powder', 'curry', 'garam masala', 'oregano', 'thyme', 'rosemary', 'basil', 'parsley', 'coriander', 'cilantro', 'mint', 'dill', 'bay lea', 'nutmeg', 'ginger', 'soy sauce', 'vinegar', 'mustard', 'ketchup', 'mayonnaise', 'mayo', 'hot sauce', 'worcestershire', 'oil', 'honey', 'syrup', 'sauce', 'spice', 'seasoning', 'chilli flake', 'stock cube']],
  ['Meat & fish', ['chicken', 'beef', 'pork', 'lamb', 'mince', 'bacon', 'sausage', 'ham', 'turkey', 'steak', 'chorizo', 'salmon', 'cod', 'fish', 'prawn', 'shrimp', 'mussel']],
  ['Dairy & eggs', ['milk', 'butter', 'cheese', 'cheddar', 'parmesan', 'mozzarella', 'feta', 'cream', 'yoghurt', 'yogurt', 'egg', 'crème fraîche', 'creme fraiche', 'halloumi', 'ricotta']],
  ['Bakery', ['bread', 'loaf', 'bun', 'roll', 'wrap', 'tortilla', 'pitta', 'pita', 'naan', 'bagel', 'baguette', 'croissant']],
  ['Pasta, rice & grains', ['pasta', 'spaghetti', 'penne', 'fusilli', 'linguine', 'tagliatelle', 'lasagne', 'noodle', 'rice', 'couscous', 'quinoa', 'oats', 'lentil', 'bulgur', 'cereal', 'granola']],
  ['Baking', ['flour', 'sugar', 'baking powder', 'baking soda', 'bicarbonate', 'yeast', 'cocoa', 'chocolate', 'vanilla', 'cornflour', 'cornstarch']],
  ['Drinks', ['wine', 'beer', 'juice', 'coffee', 'tea']],
  ['Fruit & veg', ['onion', 'garlic', 'potato', 'carrot', 'tomato', 'pepper', 'lettuce', 'spinach', 'kale', 'cabbage', 'broccoli', 'cauliflower', 'courgette', 'zucchini', 'aubergine', 'eggplant', 'mushroom', 'leek', 'celery', 'cucumber', 'avocado', 'lemon', 'lime', 'orange', 'apple', 'banana', 'berr', 'grape', 'mango', 'pear', 'peach', 'squash', 'pumpkin', 'sweetcorn', 'corn', 'bean', 'pea', 'chilli', 'chili', 'shallot', 'spring onion', 'scallion', 'rocket', 'salad', 'herb', 'beetroot', 'parsnip', 'sweet potato', 'asparagus', 'fruit']],
]

export function aisleFor(name: string): Aisle {
  const n = name.toLowerCase()
  // Longest matching word wins, so "chopped tomato" beats "tomato" and "bell pepper" isn't "pepper" the spice.
  let best: { aisle: Aisle; len: number } | null = null
  for (const [aisle, words] of AISLE_WORDS) {
    for (const w of words) {
      if (n.includes(w) && (!best || w.length > best.len)) best = { aisle, len: w.length }
    }
  }
  if (/\b(bell|red|green|yellow|orange) peppers?\b/.test(n)) return 'Fruit & veg'
  if (/\b(black|white|ground) pepper\b/.test(n)) return 'Herbs, spices & sauces'
  return best?.aisle ?? 'Other'
}

function round(n: number): number {
  if (n >= 100) return Math.round(n / 5) * 5
  if (n >= 10) return Math.round(n)
  return Math.round(n * 4) / 4 // to the nearest quarter
}

const FRACTION_TEXT: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }
function formatQty(n: number): string {
  const r = round(n)
  const whole = Math.floor(r)
  const part = FRACTION_TEXT[String(+(r - whole).toFixed(2))]
  if (part) return whole ? `${whole}${part}` : part
  return String(r)
}

function formatAmount(qty: number, unit: string): string {
  if (unit === 'g') return qty >= 1000 ? `${formatQty(qty / 1000)} kg` : `${formatQty(qty)} g`
  if (unit === 'ml') return qty >= 1000 ? `${formatQty(qty / 1000)} l` : `${formatQty(qty)} ml`
  if (!unit) return formatQty(qty)
  const plural = qty > 1 && !['g', 'ml', 'oz', 'lb', 'tsp', 'tbsp'].includes(unit)
  const word = plural ? (/(ch|sh)$/.test(unit) ? unit + 'es' : unit + 's') : unit
  return `${formatQty(qty)} ${word}`
}

/** Add up the ingredients of every recipe in these plan entries. */
export function buildGroceryList(entries: PlanEntry[], recipes: Map<string, Recipe>): GroceryItem[] {
  type Acc = { name: string; amounts: Map<string, number>; bare: boolean; recipes: Set<string> }
  const byKey = new Map<string, Acc>()
  for (const e of entries) {
    const recipe = e.recipeId ? recipes.get(e.recipeId) : undefined
    if (!recipe) continue
    const scale = e.servings && recipe.servings ? e.servings / recipe.servings : 1
    for (const line of recipe.ingredients.flatMap(splitSeasoning)) {
      const p = parseIngredient(line)
      const key = singular(p.name)
      const acc = byKey.get(key) ?? { name: p.name, amounts: new Map(), bare: false, recipes: new Set() }
      if (p.qty === null) acc.bare = true
      else acc.amounts.set(p.unit, (acc.amounts.get(p.unit) ?? 0) + p.qty * scale)
      acc.recipes.add(recipe.title)
      byKey.set(key, acc)
    }
  }
  return [...byKey.entries()]
    .map(([key, a]) => {
      const name = a.amounts.get('') && a.amounts.get('')! > 1 && a.amounts.size === 1 && key === a.name ? pluralName(a.name) : a.name
      return {
        key,
        name: name.charAt(0).toUpperCase() + name.slice(1),
        amount: [...a.amounts.entries()].map(([u, q]) => formatAmount(q, u)).join(' + '),
        aisle: aisleFor(a.name),
        recipes: [...a.recipes],
      }
    })
    .sort((x, y) => AISLES.indexOf(x.aisle) - AISLES.indexOf(y.aisle) || x.name.localeCompare(y.name))
}

function pluralName(name: string): string {
  if (/(s|sh|ch|x|o)$/.test(name)) return /o$/.test(name) ? name + 'es' : name
  if (/[^aeiou]y$/.test(name)) return name.slice(0, -1) + 'ies'
  return name + 's'
}

/** "Salt and pepper" with no amount is two things to buy. */
function splitSeasoning(line: string): string[] {
  const m = line.trim().match(/^([a-z ]+?) (?:and|&) ([a-z ]+)$/i)
  if (!m || /\d/.test(line) || m[1].split(' ').length > 2 || m[2].split(' ').length > 2) return [line]
  return [m[1], m[2]].map((n) => (n.trim().toLowerCase() === 'pepper' ? 'black pepper' : n))
}

/** The matching key for a pantry item, the same way recipe ingredients are keyed. */
export const pantryKey = (name: string) => singular(parseIngredient(name).name)

/**
 * Which pantry item covers this grocery item, if any. "olive oil" in the pantry covers
 * "extra virgin olive oil", but one-word items must match exactly so "pepper" doesn't cover "red pepper".
 */
export function pantryMatch(itemKey: string, pantry: PantryItem[]): PantryItem | undefined {
  return pantry.find((p) => {
    const k = pantryKey(p.name)
    return k === itemKey || (k.includes(' ') && itemKey.endsWith(' ' + k))
  })
}
