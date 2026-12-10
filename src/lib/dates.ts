/** Dates are plain local "YYYY-MM-DD" strings so a plan never shifts with time zones. */

const pad = (n: number) => String(n).padStart(2, '0')

export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, days: number): string {
  const d = fromKey(key)
  d.setDate(d.getDate() + days)
  return toKey(d)
}

export const todayKey = () => toKey(new Date())

/** The Monday of the week that holds this date. */
export function weekStart(key: string): string {
  const day = fromKey(key).getDay() // 0 = Sunday
  return addDays(key, -((day + 6) % 7))
}

export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i))

export const isDateKey = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

export function dayName(key: string, style: 'long' | 'short' = 'long') {
  return fromKey(key).toLocaleDateString(undefined, { weekday: style })
}

export function shortDate(key: string) {
  return fromKey(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export function weekLabel(start: string) {
  const thisWeek = weekStart(todayKey())
  if (start === thisWeek) return 'This week'
  if (start === addDays(thisWeek, 7)) return 'Next week'
  if (start === addDays(thisWeek, -7)) return 'Last week'
  return `${shortDate(start)} – ${shortDate(addDays(start, 6))}`
}
