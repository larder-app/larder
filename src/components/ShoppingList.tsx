import { useMemo, useState } from 'react'
import type { PantryItem, PlanEntry, Recipe, Shopping } from '../lib/types'
import { AISLES, aisleFor, buildGroceryList, pantryMatch, type GroceryItem } from '../lib/grocery'
import { addDays, dayName } from '../lib/dates'
import WeekNav from './WeekNav'
import Icon from './Icon'

type Props = {
  week: string
  plan: PlanEntry[]
  recipes: Map<string, Recipe>
  shopping: Shopping
  pantry: PantryItem[]
  onMarkLow: (pantryId: string) => void
  onWeekChange: (w: string) => void
  onToggleItem: (key: string) => void
  onAddExtra: (text: string) => void
  onToggleExtra: (id: string) => void
  /** Clears ticks; pantry items that were bought are no longer running low. */
  onClearTicked: (boughtPantryIds: string[]) => void
  onServings: (entryId: string, servings: number) => void
  onGoToPlan: () => void
}

export default function ShoppingList(props: Props) {
  const { week, plan, recipes, shopping, pantry, onToggleItem, onToggleExtra } = props
  const [extra, setExtra] = useState('')
  const [showMeals, setShowMeals] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const entries = useMemo(
    () =>
      plan
        .filter((e) => e.date >= week && e.date <= addDays(week, 6) && e.recipeId && recipes.has(e.recipeId))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [plan, week, recipes]
  )
  const allItems = useMemo(() => buildGroceryList(entries, recipes), [entries, recipes])
  const ticked = new Set(shopping.checked[week] ?? [])
  const matched = new Map(allItems.map((i) => [i.key, pantryMatch(i.key, pantry)]))
  // You have it at home (and it isn't running low): skip it.
  const skipped = allItems.filter((i) => {
    const p = matched.get(i.key)
    return p && !p.low
  })
  // Running low but not in any recipe this week: still goes on the list.
  const usedPantryIds = new Set([...matched.values()].map((p) => p?.id))
  const lowItems: GroceryItem[] = pantry
    .filter((p) => p.low && !usedPantryIds.has(p.id))
    .map((p) => ({ key: `pantry:${p.id}`, name: p.name, amount: '', aisle: aisleFor(p.name), recipes: ['Running low'] }))
  const items = [...allItems.filter((i) => !skipped.includes(i)), ...lowItems]
  const todo = items.filter((i) => !ticked.has(i.key))
  const done = items.filter((i) => ticked.has(i.key))
  const boughtPantryIds = done
    .map((i) => (i.key.startsWith('pantry:') ? i.key.slice(7) : matched.get(i.key)?.id))
    .filter((id): id is string => !!id)
  const [showSkipped, setShowSkipped] = useState(false)
  const extrasTodo = shopping.extras.filter((e) => !e.checked)
  const extrasDone = shopping.extras.filter((e) => e.checked)
  const total = items.length + shopping.extras.length
  const left = todo.length + extrasTodo.length

  const share = async () => {
    const lines: string[] = []
    if (extrasTodo.length) lines.push('Extras', ...extrasTodo.map((e) => `• ${e.text}`), '')
    for (const aisle of AISLES) {
      const inAisle = todo.filter((i) => i.aisle === aisle)
      if (inAisle.length) lines.push(aisle, ...inAisle.map((i) => `• ${i.name}${i.amount ? ` (${i.amount})` : ''}`), '')
    }
    const text = `Shopping list\n\n${lines.join('\n').trim()}`
    try {
      if (navigator.share) await navigator.share({ title: 'Shopping list', text })
      else {
        await navigator.clipboard.writeText(text)
        setMessage('List copied. Paste it into a message or note.')
      }
    } catch {
      /* cancelled */
    }
  }

  const row = (i: GroceryItem, isDone: boolean) => (
    <li key={i.key} className={`item ${isDone ? 'done' : ''}`} onClick={() => onToggleItem(i.key)}>
      <span className="tick">{isDone ? '✓' : ''}</span>
      <span className="item-main">
        <span className="item-name">
          {i.name} {i.amount && <span className="item-amount">{i.amount}</span>}
        </span>
        {!isDone && <span className="muted small">{i.recipes.join(', ')}</span>}
      </span>
    </li>
  )

  return (
    <div className="screen with-tabs">
      <header className="bar">
        <span />
        <span className="bar-label">Shopping list</span>
        {left > 0 ? (
          <button className="round" onClick={share} aria-label="Share list">
            <Icon name="share" />
          </button>
        ) : (
          <span className="round-spacer" />
        )}
      </header>
      <div className="hero-title">
        <h1>
          Shop smart,
          <br />
          <em>waste less</em>
        </h1>
      </div>

      <WeekNav
        week={week}
        onChange={props.onWeekChange}
        subtitle={total === 0 ? 'Nothing to buy yet' : left === 0 ? 'All done 🎉' : `${left} of ${total} left to buy`}
      />

      {message && <p className="notice">{message}</p>}

      {entries.length > 0 && (
        <section className="meals-box">
          <button className="ghost block meals-toggle" onClick={() => setShowMeals((s) => !s)}>
            <span>
              For {entries.length} {entries.length === 1 ? 'meal' : 'meals'}
            </span>
            <span>{showMeals ? 'Hide' : 'Change servings'}</span>
          </button>
          {showMeals && (
            <ul className="entries">
              {entries.map((e) => {
                const r = recipes.get(e.recipeId!)!
                const servings = e.servings ?? r.servings
                return (
                  <li key={e.id} className="entry">
                    <span className="meal-label">{dayName(e.date, 'short')}</span>
                    <span className="entry-title">{r.title}</span>
                    {servings ? (
                      <span className="stepper">
                        <button onClick={() => props.onServings(e.id, Math.max(1, servings - 1))} aria-label="Fewer people">
                          −
                        </button>
                        <span>{servings}</span>
                        <button onClick={() => props.onServings(e.id, servings + 1)} aria-label="More people">
                          +
                        </button>
                      </span>
                    ) : (
                      <span className="muted small">no servings set</span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (extra.trim()) props.onAddExtra(extra.trim())
          setExtra('')
        }}
      >
        <input placeholder="Add something else, e.g. toilet roll" value={extra} onChange={(e) => setExtra(e.target.value)} />
        <button className="primary" type="submit" disabled={!extra.trim()}>
          Add
        </button>
      </form>

      {total === 0 && (
        <div className="empty">
          <p>{skipped.length ? 'You have everything you need at home.' : 'Your shopping list is empty.'}</p>
          <p className="muted">Plan some meals for this week and their ingredients will appear here, added up and sorted by aisle.</p>
          <button className="primary" onClick={props.onGoToPlan}>
            Go to Plan
          </button>
        </div>
      )}

      {extrasTodo.length > 0 && (
        <section>
          <h2>Extras</h2>
          <ul className="items">
            {extrasTodo.map((e) => (
              <li key={e.id} className="item" onClick={() => onToggleExtra(e.id)}>
                <span className="tick" />
                <span className="item-main">
                  <span className="item-name">{e.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {AISLES.map((aisle) => {
        const inAisle = todo.filter((i) => i.aisle === aisle)
        if (!inAisle.length) return null
        return (
          <section key={aisle}>
            <h2>{aisle}</h2>
            <ul className="items">{inAisle.map((i) => row(i, false))}</ul>
          </section>
        )
      })}

      {skipped.length > 0 && (
        <section className="meals-box">
          <button className="ghost block meals-toggle" onClick={() => setShowSkipped((v) => !v)}>
            <span>
              🫙 {skipped.length} {skipped.length === 1 ? 'thing' : 'things'} you have at home
            </span>
            <span>{showSkipped ? 'Hide' : 'Show'}</span>
          </button>
          {showSkipped && (
            <ul className="entries">
              {skipped.map((i) => (
                <li key={i.key} className="entry skipped">
                  <span className="entry-title">
                    <span className="item-name">{i.name}</span>{' '}
                    {i.amount && <span className="item-amount">{i.amount}</span>}
                  </span>
                  <button className="chip need-btn" onClick={() => props.onMarkLow(matched.get(i.key)!.id)}>
                    Running low
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {done.length + extrasDone.length > 0 && (
        <section>
          <h2 className="muted">In the trolley</h2>
          <ul className="items">
            {extrasDone.map((e) => (
              <li key={e.id} className="item done" onClick={() => onToggleExtra(e.id)}>
                <span className="tick">✓</span>
                <span className="item-main">
                  <span className="item-name">{e.text}</span>
                </span>
              </li>
            ))}
            {done.map((i) => row(i, true))}
          </ul>
          <button className="ghost block" onClick={() => props.onClearTicked(boughtPantryIds)}>
            Start the list over
          </button>
        </section>
      )}
    </div>
  )
}
