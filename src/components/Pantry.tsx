import { useState } from 'react'
import type { PantryItem } from '../lib/types'
import { AISLES, aisleFor, pantryKey } from '../lib/grocery'

type Props = {
  pantry: PantryItem[]
  onAdd: (names: string[]) => void
  onToggleLow: (id: string) => void
  onRemove: (id: string) => void
}

const STAPLES = [
  'Salt',
  'Black pepper',
  'Olive oil',
  'Vegetable oil',
  'Butter',
  'Plain flour',
  'Sugar',
  'Rice',
  'Pasta',
  'Garlic',
  'Onions',
  'Stock cubes',
  'Soy sauce',
  'Eggs',
  'Milk',
  'Ground cumin',
  'Paprika',
  'Dried oregano',
]

export default function Pantry({ pantry, onAdd, onToggleLow, onRemove }: Props) {
  const [text, setText] = useState('')
  const have = new Set(pantry.map((p) => pantryKey(p.name)))
  const suggestions = STAPLES.filter((s) => !have.has(pantryKey(s)))
  const lowCount = pantry.filter((p) => p.low).length

  const add = () => {
    // Allow "salt, pepper, rice" in one go.
    const names = text
      .split(/,|\n/)
      .map((n) => n.trim())
      .map((n) => n.charAt(0).toUpperCase() + n.slice(1))
      .filter((n) => n && !have.has(pantryKey(n)))
    if (names.length) onAdd(names)
    setText('')
  }

  return (
    <div className="screen with-tabs">
      <div className="hero-title">
        <h1>Your pantry</h1>
      </div>
      <p className="muted small">
        Things you usually have at home. They're left off your shopping list. Tap <strong>Low</strong> when one runs out and
        it goes back on the list.
      </p>

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input placeholder="Add an item, e.g. honey" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="primary" type="submit" disabled={!text.trim()}>
          Add
        </button>
      </form>

      {suggestions.length > 0 && (
        <section>
          <p className="muted small chips-label">Quick add</p>
          <div className="chips wrap">
            {suggestions.map((s) => (
              <button key={s} className="chip" onClick={() => onAdd([s])}>
                + {s}
              </button>
            ))}
          </div>
        </section>
      )}

      {pantry.length === 0 ? (
        <div className="empty">
          <p>Your pantry is empty.</p>
          <p className="muted">Add the basics you always keep in, like salt, oil and rice.</p>
        </div>
      ) : (
        <>
          {lowCount > 0 && (
            <p className="notice small">
              {lowCount} running low. {lowCount === 1 ? "It's" : "They're"} on your shopping list.
            </p>
          )}
          {AISLES.map((aisle) => {
            const inAisle = pantry.filter((p) => aisleFor(p.name) === aisle).sort((a, b) => a.name.localeCompare(b.name))
            if (!inAisle.length) return null
            return (
              <section key={aisle}>
                <h2>{aisle}</h2>
                <ul className="items">
                  {inAisle.map((p) => (
                    <li key={p.id} className={`item pantry-item ${p.low ? 'is-low' : ''}`}>
                      <span className="item-main">
                        <span className="item-name">{p.name}</span>
                        {p.low && <span className="small low-text">Running low, on your list</span>}
                      </span>
                      <button className={`chip low-btn ${p.low ? 'on' : ''}`} onClick={() => onToggleLow(p.id)}>
                        Low
                      </button>
                      <button className="remove" onClick={() => onRemove(p.id)} aria-label={`Remove ${p.name}`}>
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}
