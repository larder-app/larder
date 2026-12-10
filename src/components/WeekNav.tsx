import { addDays, weekLabel } from '../lib/dates'

export default function WeekNav({ week, subtitle, onChange }: { week: string; subtitle: string; onChange: (w: string) => void }) {
  return (
    <div className="week-nav">
      <button className="ghost" onClick={() => onChange(addDays(week, -7))} aria-label="Previous week">
        ‹
      </button>
      <div className="center">
        <div className="week-title">{weekLabel(week)}</div>
        <div className="muted small">{subtitle}</div>
      </div>
      <button className="ghost" onClick={() => onChange(addDays(week, 7))} aria-label="Next week">
        ›
      </button>
    </div>
  )
}
