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
  notes: string
  favorite: boolean
  createdAt: number
  updatedAt: number
}

export type LarderData = {
  version: 1
  recipes: Recipe[]
}
