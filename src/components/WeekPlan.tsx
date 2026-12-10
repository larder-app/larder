import { MEALS, type PlanEntry, type Recipe } from '../lib/types'
import { addDays, dayName, shortDate, todayKey, weekDays, weekLabel } from '../lib/dates'

type Props = {
  week: string
  plan: PlanEntry[]
  recipes: Map<string, Recipe>
  onWeekChange: (week: string) => void
  onAdd: (date: string) => void
  onOpenRecipe: (id: string) => void
  onRemove: (entryId: string) => void
  onRepeatLastWeek: () => void
}

const mealOrder = (e: PlanEntry) => MEALS.indexOf(e.meal)

export default function WeekPlan({ week, plan, recipes, onWeekChange, onAdd, onOpenRecipe, onRemove, onRepeatLastWeek }: Props) {
  const days = weekDays(week)
  const today = todayKey()
  const inWeek = plan.filter((e) => e.date >= days[0] && e.date <= days[6])
  const lastWeekCount = plan.filter((e) => e.date >= addDays(week, -7) && e.date < week).length
  const recipeCount = inWeek.filter((e) => e.recipeId).length

  return (
    <div className="screen with-tabs">
      <header className="bar">
        <h1>Plan</h1>
      </header>

      <div className="week-nav">
        <button className="ghost" onClick={() => onWeekChange(addDays(week, -7))} aria-label="Previous week">
          ‹
        </button>
        <div className="center">
          <div className="week-title">{weekLabel(week)}</div>
          <div className="muted small">
            {recipeCount === 0 ? 'Nothing planned yet' : `${recipeCount} ${recipeCount === 1 ? 'meal' : 'meals'} planned`}
          </div>
        </div>
        <button className="ghost" onClick={() => onWeekChange(addDays(week, 7))} aria-label="Next week">
          ›
        </button>
      </div>

      {inWeek.length === 0 && lastWeekCount > 0 && (
        <button className="ghost block" onClick={onRepeatLastWeek}>
          ↻ Repeat last week's plan
        </button>
      )}

      <ul className="days">
        {days.map((date) => {
          const entries = inWeek.filter((e) => e.date === date).sort((a, b) => mealOrder(a) - mealOrder(b))
          return (
            <li key={date} className={`day ${date === today ? 'today' : ''} ${date < today ? 'past' : ''}`}>
              <div className="day-head">
                <span>
                  <strong>{dayName(date)}</strong> <span className="muted small">{shortDate(date)}</span>
                  {date === today && <span className="today-badge">Today</span>}
                </span>
                <button className="ghost add-btn" onClick={() => onAdd(date)} aria-label={`Add to ${dayName(date)}`}>
                  + Add
                </button>
              </div>
              {entries.length > 0 && (
                <ul className="entries">
                  {entries.map((e) => {
                    const recipe = e.recipeId ? recipes.get(e.recipeId) : undefined
                    return (
                      <li key={e.id} className="entry">
                        <span className="meal-label">{e.meal}</span>
                        {recipe ? (
                          <button className="entry-title link" onClick={() => onOpenRecipe(recipe.id)}>
                            {recipe.title}
                          </button>
                        ) : (
                          <span className="entry-title note">{e.note || 'Recipe removed'}</span>
                        )}
                        <button className="remove" onClick={() => onRemove(e.id)} aria-label="Remove from plan">
                          ×
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
