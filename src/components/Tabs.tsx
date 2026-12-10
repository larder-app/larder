export type Tab = 'plan' | 'shop' | 'recipes'

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'plan', icon: '📅', label: 'Plan' },
  { id: 'shop', icon: '🛒', label: 'Shop' },
  { id: 'recipes', icon: '📖', label: 'Recipes' },
]

export default function Tabs({ current, onChange }: { current: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="tabs">
      {TABS.map((t) => (
        <button key={t.id} className={current === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>
          <span aria-hidden>{t.icon}</span>
          {t.label}
        </button>
      ))}
    </nav>
  )
}
