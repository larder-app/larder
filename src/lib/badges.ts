import type { Recipe } from './types'

/** Short labels shown on recipe cards, worked out from nutrition per serving and cooking time. */
export const BADGES = ['High protein', 'Low carb', 'Low calorie', 'Quick'] as const
export type Badge = (typeof BADGES)[number]

export function recipeBadges(r: Pick<Recipe, 'nutrition' | 'minutes' | 'tags'>): Badge[] {
  const out: Badge[] = []
  const n = r.nutrition
  const tagged = (t: string) => r.tags.includes(t)
  if ((n && n.protein >= 30) || tagged('high protein')) out.push('High protein')
  if ((n && n.carbs <= 20) || tagged('low carb')) out.push('Low carb')
  if ((n && n.calories <= 500) || tagged('low calorie')) out.push('Low calorie')
  if ((r.minutes && r.minutes <= 30) || tagged('quick')) out.push('Quick')
  return out
}

export function nutritionLine(r: Pick<Recipe, 'nutrition'>): string {
  const n = r.nutrition
  if (!n) return ''
  return `${Math.round(n.calories)} cal · ${Math.round(n.protein)}g protein · ${Math.round(n.carbs)}g carbs · ${Math.round(n.fat)}g fat`
}
