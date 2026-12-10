import { useMemo, useState } from 'react'
import type { Meal, Recipe } from '../lib/types'
import { dayName, shortDate } from '../lib/dates'
import MealChips from './MealChips'
import OnlineSearch from './OnlineSearch'
import type { Idea } from '../lib/ideas'
import IdeaBadges from './IdeaBadges'
import { recipeBadges } from '../lib/badges'

type Props = {
  date: string
  recipes: Recipe[]
  onPick: (meal: Meal, choice: { recipeId: string } | { note: string }) => void
  onCancel: () => void
  onNewRecipe: () => void
  onPickOnline: (meal: Meal, idea: Idea) => void
}

const QUICK_NOTES = ['Leftovers', 'Eat out', 'Takeaway']

/** Pick what to eat on one day: a recipe from the box, or a quick note. */
export default function AddToDay({ date, recipes, onPick, onCancel, onNewRecipe, onPickOnline }: Props) {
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
        placeholder="Search, e.g. spaghetti"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {recipes.length > 0 && <h2>Your recipes</h2>}
      {recipes.length === 0 ? (
        <div className="empty">
          <p>Your recipe box is empty. Search above to find recipes online, or</p>
          <button className="ghost" onClick={onNewRecipe}>
            Write your own recipe
          </button>
        </div>
      ) : shown.length === 0 ? (
        <p className="muted small">None of your recipes match.</p>
      ) : (
        <ul className="cards">
          {shown.map((r) => (
            <li key={r.id} className="card" onClick={() => onPick(meal, { recipeId: r.id })}>
              {r.imageUrl && <img className="thumb" src={r.imageUrl} alt="" loading="lazy" />}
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
                <IdeaBadges badges={recipeBadges(r)} />
              </div>
              <span className="plus">+</span>
            </li>
          ))}
        </ul>
      )}

      <OnlineSearch
        query={query}
        haveIds={new Set(recipes.map((r) => r.id))}
        onPick={(m) => onPickOnline(meal, m)}
      />
      {query.trim().length < 3 && <p className="muted small">Type 3 or more letters to also search for new recipes online.</p>}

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
