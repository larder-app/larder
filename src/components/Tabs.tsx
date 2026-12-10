import Icon from './Icon'

export type Tab = 'plan' | 'shop' | 'pantry' | 'recipes'

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'plan', icon: 'calendar', label: 'Plan' },
  { id: 'shop', icon: 'cart', label: 'Shop' },
  { id: 'pantry', icon: 'jar', label: 'Pantry' },
  { id: 'recipes', icon: 'book', label: 'Recipes' },
]

/** Floating bottom bar. */
export default function Tabs({ current, onChange }: { current: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="tabs">
      {TABS.map((t) => (
        <button key={t.id} className={current === t.id ? 'on' : ''} onClick={() => onChange(t.id)} aria-label={t.label}>
          <Icon name={t.icon} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
