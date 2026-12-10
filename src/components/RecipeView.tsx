import { useState } from 'react'
import type { Recipe } from '../lib/types'
import { nutritionLine, recipeBadges } from '../lib/badges'
import IdeaBadges from './IdeaBadges'

type Props = {
  recipe: Recipe
  backLabel: string
  onBack: () => void
  onAddToPlan: () => void
  onEdit: () => void
  onToggleFavorite: () => void
}

export default function RecipeView({ recipe: r, backLabel, onBack, onEdit, onToggleFavorite, onAddToPlan }: Props) {
  const [done, setDone] = useState<Set<number>>(new Set())
  const toggleStep = (i: number) =>
    setDone((s) => {
      const next = new Set(s)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  return (
    <div className="screen">
      <header className="bar">
        <button className="ghost" onClick={onBack}>
          ‹ {backLabel}
        </button>
        <div className="bar-actions">
          <button className={`star ${r.favorite ? 'on' : ''}`} onClick={onToggleFavorite} aria-label="Favourite">
            {r.favorite ? '★' : '☆'}
          </button>
          <button className="ghost" onClick={onEdit}>
            Edit
          </button>
        </div>
      </header>

      {r.imageUrl ? (
        <div className="recipe-hero">
          <img src={r.imageUrl} alt="" />
          <div className="photo-text">
            <h1 className="photo-title big">{r.title}</h1>
            <span className="photo-sub">{recipeBadges(r).join(' · ')}</span>
          </div>
        </div>
      ) : (
        <h1 className="recipe-title">{r.title}</h1>
      )}
      <p className="muted">
        {[r.minutes ? `${r.minutes} min` : null, r.servings ? `Serves ${r.servings}` : null].filter(Boolean).join(' · ')}
      </p>
      {!r.imageUrl && <IdeaBadges badges={recipeBadges(r)} />}
      {r.nutrition && <p className="muted small nutrition">Per serving: {nutritionLine(r)}</p>}
      <button className="primary block" onClick={onAddToPlan}>
        📅 Add to plan
      </button>
      {r.tags.length > 0 && (
        <div className="chips">
          {r.tags.map((t) => (
            <span key={t} className="chip static">
              {t}
            </span>
          ))}
        </div>
      )}

      {r.ingredients.length > 0 && (
        <section>
          <h2>Ingredients</h2>
          <ul className="ingredients">
            {r.ingredients.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      {r.steps.length > 0 && (
        <section>
          <h2>Method</h2>
          <ol className="steps">
            {r.steps.map((line, i) => (
              <li key={i} className={done.has(i) ? 'done' : ''} onClick={() => toggleStep(i)}>
                {line}
              </li>
            ))}
          </ol>
        </section>
      )}

      {r.notes && (
        <section>
          <h2>Notes</h2>
          <p className="notes">{r.notes}</p>
        </section>
      )}

      {r.sourceUrl && (
        <p>
          <a href={r.sourceUrl} target="_blank" rel="noreferrer">
            Original recipe ↗
          </a>
        </p>
      )}
    </div>
  )
}
