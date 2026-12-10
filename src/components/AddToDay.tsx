import { useMemo, useState } from 'react'
import type { Meal, Recipe } from '../lib/types'
import { dayName, shortDate } from '../lib/dates'
import MealChips from './MealChips'

type Props = {
  date: string
  recipes: Recipe[]
  onPick: (meal: Meal, choice: { recipeId: string } | { note: string }) => void
  onCancel: () => void
  onNewRecipe: () => void
}

const QUICK_NOTES = ['Leftovers', 'Eat out', 'Takeaway']

/** Pick what to eat on one day: a recipe from the box, or a quick note. */
export default function AddToDay({ date, recipes, onPick, onCancel, onNewRecipe }: Props) {
  const [meal, setMeal] = useState<Meal>('dinner')
  const [query, setQuery] = useState('')
  const [note, setNote] = useState('')

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return recipes
      .filter((r) => !q || r.title.toLowerCase().includes(q) || r.tags.some((t) => t.includes(q)))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title))
  }, [recipes, query])

  return (
    <div className="screen">
      <header className="bar">
        <button className="ghost" onClick={onCancel}>
          Cancel
        </button>
        <h1 className="bar-title">
          {dayName(date)} {shortDate(date)}
        </h1>
        <span />
      </header>

      <MealChips value={meal} onChange={setMeal} />

      <input
        className="search"
        type="search"
        placeholder="Search your recipes"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {recipes.length === 0 ? (
        <div className="empty">
          <p>Your recipe box is empty.</p>
          <button className="primary" onClick={onNewRecipe}>
            Add a recipe
          </button>
        </div>
      ) : shown.length === 0 ? (
        <p className="muted center">Nothing matches.</p>
      ) : (
        <ul className="cards">
          {shown.map((r) => (
            <li key={r.id} className="card" onClick={() => onPick(meal, { recipeId: r.id })}>
              <div className="card-main">
                <span className="card-title">
                  {r.favorite && <span className="fav-dot">★ </span>}
                  {r.title}
                </span>
                {(r.minutes || r.tags.length > 0) && (
                  <span className="muted small">
                    {[r.minutes ? `${r.minutes} min` : null, ...r.tags.slice(0, 3)].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
              <span className="plus">+</span>
            </li>
          ))}
        </ul>
      )}

      <h2>Or just a note</h2>
      <div className="chips">
        {QUICK_NOTES.map((n) => (
          <button key={n} className="chip" onClick={() => onPick(meal, { note: n })}>
            {n}
          </button>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (note.trim()) onPick(meal, { note: note.trim() })
        }}
      >
        <input placeholder="e.g. Dinner at Mum's" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="primary" type="submit" disabled={!note.trim()}>
          Add
        </button>
      </form>
    </div>
  )
}
