import { useMemo, useState } from 'react'
import type { Recipe } from '../lib/types'

type Props = {
  recipes: Recipe[]
  onOpen: (id: string) => void
  onAdd: () => void
  onBackup: () => void
  onToggleFavorite: (id: string) => void
}

export default function RecipeList({ recipes, onOpen, onAdd, onBackup, onToggleFavorite }: Props) {
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [favoritesOnly, setFavoritesOnly] = useState(false)

  const allTags = useMemo(() => [...new Set(recipes.flatMap((r) => r.tags))].sort(), [recipes])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return recipes
      .filter((r) => !favoritesOnly || r.favorite)
      .filter((r) => !tag || r.tags.includes(tag))
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.tags.some((t) => t.includes(q)) ||
          r.ingredients.some((i) => i.toLowerCase().includes(q))
      )
      .sort((a, b) => a.title.localeCompare(b.title))
  }, [recipes, query, tag, favoritesOnly])

  return (
    <div className="screen with-tabs">
      <header className="bar">
        <h1>Recipes</h1>
        <div className="bar-actions">
          <button className="ghost" onClick={onBackup} aria-label="Backup">
            Backup
          </button>
          <button className="primary" onClick={onAdd}>
            + Add
          </button>
        </div>
      </header>

      <input
        className="search"
        type="search"
        placeholder="Search recipes or ingredients"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {(allTags.length > 0 || recipes.some((r) => r.favorite)) && (
        <div className="chips">
          <button className={`chip ${favoritesOnly ? 'on' : ''}`} onClick={() => setFavoritesOnly((f) => !f)}>
            ★ Favourites
          </button>
          {allTags.map((t) => (
            <button key={t} className={`chip ${tag === t ? 'on' : ''}`} onClick={() => setTag(tag === t ? null : t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      {recipes.length === 0 ? (
        <div className="empty">
          <p>No recipes yet.</p>
          <p>Add the meals you cook most often. They'll be the building blocks of your weekly plan.</p>
          <button className="primary" onClick={onAdd}>
            Add your first recipe
          </button>
        </div>
      ) : shown.length === 0 ? (
        <p className="muted center">Nothing matches.</p>
      ) : (
        <ul className="cards">
          {shown.map((r) => (
            <li key={r.id} className="card" onClick={() => onOpen(r.id)}>
              <div className="card-main">
                <span className="card-title">{r.title}</span>
                <span className="muted small">
                  {[
                    r.minutes ? `${r.minutes} min` : null,
                    r.servings ? `serves ${r.servings}` : null,
                    r.ingredients.length ? `${r.ingredients.length} ingredients` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              <button
                className={`star ${r.favorite ? 'on' : ''}`}
                aria-label={r.favorite ? 'Remove from favourites' : 'Add to favourites'}
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleFavorite(r.id)
                }}
              >
                {r.favorite ? '★' : '☆'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
