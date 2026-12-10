import { useState } from 'react'
import { blankRecipe, toLines, toTags } from '../lib/store'
import type { Recipe } from '../lib/types'

type Props = {
  recipe?: Recipe
  onSave: (r: Recipe) => void
  onCancel: () => void
  onDelete?: () => void
}

const toNum = (s: string) => {
  const n = parseInt(s, 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

export default function RecipeEditor({ recipe, onSave, onCancel, onDelete }: Props) {
  const base = recipe ?? blankRecipe()
  const [title, setTitle] = useState(base.title)
  const [servings, setServings] = useState(base.servings?.toString() ?? '')
  const [minutes, setMinutes] = useState(base.minutes?.toString() ?? '')
  const [tags, setTags] = useState(base.tags.join(', '))
  const [ingredients, setIngredients] = useState(base.ingredients.join('\n'))
  const [steps, setSteps] = useState(base.steps.join('\n'))
  const [notes, setNotes] = useState(base.notes)
  const [sourceUrl, setSourceUrl] = useState(base.sourceUrl)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const canSave = title.trim() !== ''

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    onSave({
      ...base,
      title: title.trim(),
      servings: toNum(servings),
      minutes: toNum(minutes),
      tags: toTags(tags),
      ingredients: toLines(ingredients),
      steps: toLines(steps),
      notes: notes.trim(),
      sourceUrl: sourceUrl.trim(),
      updatedAt: Date.now(),
    })
  }

  return (
    <form className="screen" onSubmit={submit}>
      <header className="bar">
        <button type="button" className="ghost" onClick={onCancel}>
          Cancel
        </button>
        <h1 className="bar-title">{recipe ? 'Edit recipe' : 'New recipe'}</h1>
        <button type="submit" className="primary" disabled={!canSave}>
          Save
        </button>
      </header>

      <label>
        Name
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Chicken traybake" autoFocus={!recipe} />
      </label>

      <div className="row">
        <label>
          Serves
          <input inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value)} placeholder="4" />
        </label>
        <label>
          Minutes
          <input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="30" />
        </label>
      </div>

      <label>
        Tags <span className="muted small">comma separated</span>
        <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="dinner, vegetarian, quick" />
      </label>

      <label>
        Ingredients <span className="muted small">one per line</span>
        <textarea
          rows={7}
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
          placeholder={'4 chicken thighs\n2 red onions\n1 tbsp olive oil'}
        />
      </label>

      <label>
        Method <span className="muted small">one step per line</span>
        <textarea
          rows={7}
          value={steps}
          onChange={(e) => setSteps(e.target.value)}
          placeholder={'Heat the oven to 200°C.\nToss everything in a tray.\nRoast for 35 minutes.'}
        />
      </label>

      <label>
        Notes
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>

      <label>
        Link to original <span className="muted small">optional</span>
        <input type="url" inputMode="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://" />
      </label>

      {onDelete &&
        (confirmDelete ? (
          <div className="danger-zone">
            <span>Delete this recipe for good?</span>
            <button type="button" className="danger" onClick={onDelete}>
              Delete
            </button>
            <button type="button" className="ghost" onClick={() => setConfirmDelete(false)}>
              Keep
            </button>
          </div>
        ) : (
          <button type="button" className="ghost danger-text" onClick={() => setConfirmDelete(true)}>
            Delete recipe
          </button>
        ))}
    </form>
  )
}
