import { useMemo, useState } from 'react'
import type { Recipe } from '../lib/types'
import type { Idea } from '../lib/ideas'
import { BADGES, recipeBadges, type Badge } from '../lib/badges'
import IdeaBadges from './IdeaBadges'
import OnlineSearch from './OnlineSearch'
import Icon from './Icon'

type Props = {
  recipes: Recipe[]
  onOpen: (id: string) => void
  onAdd: () => void
  onBackup: () => void
  onToggleFavorite: (id: string) => void
  onPickOnline: (idea: Idea) => void
}

export default function RecipeList({ recipes, onOpen, onAdd, onBackup, onToggleFavorite, onPickOnline }: Props) {
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [badge, setBadge] = useState<Badge | null>(null)
  const presentBadges = useMemo(() => BADGES.filter((b) => recipes.some((r) => recipeBadges(r).includes(b))), [recipes])

  const allTags = useMemo(() => [...new Set(recipes.flatMap((r) => r.tags))].sort(), [recipes])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return recipes
      .filter((r) => !favoritesOnly || r.favorite)
      .filter((r) => !tag || r.tags.includes(tag))
      .filter((r) => !badge || recipeBadges(r).includes(badge))
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.tags.some((t) => t.includes(q)) ||
          r.ingredients.some((i) => i.toLowerCase().includes(q))
      )
      .sort((a, b) => a.title.localeCompare(b.title))
  }, [recipes, query, tag, favoritesOnly, badge])

  return (
    <div className="screen with-tabs">
      <header className="bar">
        <button className="round" onClick={onBackup} aria-label="Settings">
          <Icon name="gear" />
        </button>
        <span className="bar-label">Recipes</span>
        <button className="round lime" onClick={onAdd} aria-label="Add a recipe">
          <Icon name="plus" />
        </button>
      </header>
      <div className="hero-title">
        <h1>Your recipe box</h1>
        <p>{recipes.length === 1 ? '1 recipe' : `${recipes.length} recipes`} saved</p>
      </div>

      <input
        className="search"
        type="search"
        placeholder="Search your recipes or find new ones"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {(allTags.length > 0 || presentBadges.length > 0 || recipes.some((r) => r.favorite)) && (
        <div className="chips">
          <button className={`chip ${favoritesOnly ? 'on' : ''}`} onClick={() => setFavoritesOnly((f) => !f)}>
            ★ Favourites
          </button>
          {presentBadges.map((b) => (
            <button key={b} className={`chip ${badge === b ? 'on' : ''}`} onClick={() => setBadge(badge === b ? null : b)}>
              {b}
            </button>
          ))}
          {allTags.map((t) => (
            <button key={t} className={`chip ${tag === t ? 'on' : ''}`} onClick={() => setTag(tag === t ? null : t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      {recipes.length === 0 && !query.trim() ? (
        <div className="empty">
          <p>No recipes yet.</p>
          <p>Search above to find recipes online (try "lasagne"), or add your own.</p>
          <button className="primary" onClick={onAdd}>
            Write your own recipe
          </button>
        </div>
      ) : shown.length === 0 ? (
        <p className="muted small">None of your recipes match.</p>
      ) : (
        <ul className="cards">
          {shown.map((r) => (
            r.imageUrl ? (
              <li key={r.id} className="photo-card" onClick={() => onOpen(r.id)}>
                <img src={r.imageUrl} alt="" loading="lazy" />
                <button
                  className={`photo-star ${r.favorite ? 'on' : ''}`}
                  aria-label={r.favorite ? 'Remove from favourites' : 'Add to favourites'}
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggleFavorite(r.id)
                  }}
                >
                  {r.favorite ? '★' : '☆'}
                </button>
                <div className="photo-text">
                  <span className="photo-title">{r.title}</span>
                  <span className="photo-sub">
                    {[r.minutes ? `${r.minutes} min` : null, ...recipeBadges(r)].filter(Boolean).join(' · ')}
                  </span>
                </div>
              </li>
            ) : (
              <li key={r.id} className="card" onClick={() => onOpen(r.id)}>
                {r.imageUrl && <img className="thumb" src={r.imageUrl} alt="" loading="lazy" />}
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
                  <IdeaBadges badges={recipeBadges(r)} />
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
            )
          ))}
        </ul>
      )}
      <OnlineSearch query={query} haveIds={new Set(recipes.map((r) => r.id))} onPick={onPickOnline} />
    </div>
  )
}
