import { useEffect, useState } from 'react'
import { searchIdeas, usingSpoonacular, type Idea } from '../lib/ideas'
import IdeaBadges from './IdeaBadges'

type Props = {
  query: string
  /** Recipe ids already in the box, so they aren't shown twice. */
  haveIds: Set<string>
  onPick: (idea: Idea) => void
}

/** Recipes from the online library that match what you typed. */
export default function OnlineSearch({ query, haveIds, onPick }: Props) {
  const q = query.trim()
  const [results, setResults] = useState<{ q: string; ideas: Idea[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (q.length < 3) return
    let cancelled = false
    // Wait until typing pauses: each Spoonacular search uses some of the daily allowance.
    const timer = setTimeout(() => {
      searchIdeas(q)
        .then((ideas) => {
          if (cancelled) return
          setResults({ q, ideas })
          setError(null)
        })
        .catch((e: Error) => !cancelled && setError(e.message))
    }, 700)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [q])

  if (q.length < 3) return null
  const ideas = results?.q === q ? results.ideas.filter((m) => !haveIds.has(m.id)) : null

  return (
    <section>
      <h2>Find new recipes</h2>
      {error ? (
        <p className="muted small">{error}</p>
      ) : ideas === null ? (
        <p className="muted small">Searching…</p>
      ) : ideas.length === 0 ? (
        <p className="muted small">No new recipes found for "{q}". Try a simpler word, like "pasta" or "curry".</p>
      ) : (
        <ul className="cards">
          {ideas.slice(0, 15).map((m) => (
            <li key={m.id} className="card" onClick={() => onPick(m)}>
              <img className="thumb" src={m.imageUrl} alt="" loading="lazy" />
              <div className="card-main">
                <span className="card-title">{m.title}</span>
                <span className="muted small">{m.subtitle}</span>
                <IdeaBadges badges={m.badges} />
              </div>
              <span className="plus">+</span>
            </li>
          ))}
        </ul>
      )}
      {usingSpoonacular() && <Attribution />}
    </section>
  )
}

export function Attribution() {
  return (
    <p className="muted small center">
      Recipes from{' '}
      <a href="https://spoonacular.com/food-api" target="_blank" rel="noreferrer">
        spoonacular
      </a>
    </p>
  )
}
