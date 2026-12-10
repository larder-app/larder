import { useState } from 'react'
import type { Meal, PlanEntry, Recipe } from '../lib/types'
import { addDays, dayName, shortDate, todayKey, weekStart, weekDays } from '../lib/dates'
import MealChips from './MealChips'

type Props = {
  recipe: Recipe
  plan: PlanEntry[]
  titleOf: (e: PlanEntry) => string
  onPick: (date: string, meal: Meal) => void
  onCancel: () => void
}

/** From a recipe: choose which day (this week or next) to cook it. */
export default function AddRecipeToPlan({ recipe, plan, titleOf, onPick, onCancel }: Props) {
  const [meal, setMeal] = useState<Meal>('dinner')
  const today = todayKey()
  const thisWeek = weekStart(today)
  const groups = [
    { label: 'This week', days: weekDays(thisWeek).filter((d) => d >= today) },
    { label: 'Next week', days: weekDays(addDays(thisWeek, 7)) },
  ]

  const taken = (date: string) => plan.filter((e) => e.date === date && e.meal === meal)

  return (
    <div className="screen">
      <header className="bar">
        <button className="ghost" onClick={onCancel}>
          Cancel
        </button>
        <h1 className="bar-title">Add to plan</h1>
        <span />
      </header>
      <p className="muted">
        When will you cook <strong>{recipe.title}</strong>?
      </p>
      <MealChips value={meal} onChange={setMeal} />
      {groups.map((g) => (
        <section key={g.label}>
          <h2>{g.label}</h2>
          <ul className="cards">
            {g.days.map((d) => {
              const already = taken(d)
              return (
                <li key={d} className="card" onClick={() => onPick(d, meal)}>
                  <div className="card-main">
                    <span className="card-title">
                      {d === today ? 'Today' : dayName(d)} <span className="muted small">{shortDate(d)}</span>
                    </span>
                    {already.length > 0 && (
                      <span className="muted small">Already: {already.map(titleOf).join(', ')}</span>
                    )}
                  </div>
                  <span className="plus">+</span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
