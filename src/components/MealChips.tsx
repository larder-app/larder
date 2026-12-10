import { MEALS, type Meal } from '../lib/types'

export default function MealChips({ value, onChange }: { value: Meal; onChange: (m: Meal) => void }) {
  return (
    <div className="chips">
      {MEALS.map((m) => (
        <button key={m} className={`chip ${value === m ? 'on' : ''}`} onClick={() => onChange(m)}>
          {m[0].toUpperCase() + m.slice(1)}
        </button>
      ))}
    </div>
  )
}
