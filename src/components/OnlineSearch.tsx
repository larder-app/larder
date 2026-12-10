import { useEffect, useState } from 'react'
import { recipeIdFor, searchMeals, type Meal } from '../lib/mealdb'

type Props = {
  query: string
  /** Recipe ids already in the box, so they aren't shown twice. */
  haveIds: Set<string>
  onPick: (meal: Meal) => void
}

/** Recipes from the free online database that match what you typed. */
export default function OnlineSearch({ query, haveIds, onPick }: Props) {
  const q = query.trim()
  const [results, setResults] = useState<{ q: string; meals: Meal[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (q.length < 3) return
    let cancelled = false
    const timer = setTimeout(() => {
      searchMeals(q)
        .then((meals) => {
          if (cancelled) return
          setResults({ q, meals })
          setError(null)
        })
        .catch((e: Error) => !cancelled && setError(e.message))
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [q])

  if (q.length < 3) return null
  const meals = results?.q === q ? results.meals.filter((m) => !haveIds.has(recipeIdFor(m))) : null

  return (
    <section>
      <h2>Find new recipes</h2>
      {error ? (
        <p className="muted small">{error}</p>
      ) : meals === null ? (
        <p className="muted small">Searching…</p>
      ) : meals.length === 0 ? (
        <p className="muted small">No new recipes found for "{q}". Try a simpler word, like "pasta" or "curry".</p>
      ) : (
        <ul className="cards">
          {meals.slice(0, 15).map((m) => (
            <li key={m.id} className="card" onClick={() => onPick(m)}>
              <img className="thumb" src={`${m.imageUrl}/small`} alt="" loading="lazy" />
              <div className="card-main">
                <span className="card-title">{m.title}</span>
                <span className="muted small">{[m.area, m.category].filter((t) => t && t !== 'Unknown').join(' · ')}</span>
              </div>
              <span className="plus">+</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
