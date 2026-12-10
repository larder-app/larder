type Tab = 'plan' | 'recipes'

export default function Tabs({ current, onChange }: { current: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="tabs">
      <button className={current === 'plan' ? 'on' : ''} onClick={() => onChange('plan')}>
        <span aria-hidden>📅</span>
        Plan
      </button>
      <button className={current === 'recipes' ? 'on' : ''} onClick={() => onChange('recipes')}>
        <span aria-hidden>📖</span>
        Recipes
      </button>
    </nav>
  )
}
