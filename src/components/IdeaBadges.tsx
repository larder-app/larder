import type { Badge } from '../lib/badges'

export default function IdeaBadges({ badges }: { badges: Badge[] }) {
  if (!badges.length) return null
  return (
    <span className="badges">
      {badges.map((b) => (
        <span key={b} className={`badge badge-${b.toLowerCase().replace(/\s+/g, '-')}`}>
          {b}
        </span>
      ))}
    </span>
  )
}
