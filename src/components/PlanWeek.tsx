import { useState } from 'react'
import { ADVENTURE, DIETS, EFFORT, GOALS, MOODS, TIMES, defaultAnswers, type Diet, type WeekAnswers } from '../lib/mealdb'
import { suggestIdeas, usingSpoonacular, type Idea } from '../lib/ideas'
import IdeaBadges from './IdeaBadges'
import { Attribution } from './OnlineSearch'
import { MEALS, type Meal as MealPeriod, type PlanEntry } from '../lib/types'
import { dayName, shortDate, todayKey, weekDays, weekLabel } from '../lib/dates'

export type Assignment = { idea: Idea; date: string; period: MealPeriod }

type Props = {
  week: string
  plan: PlanEntry[]
  haveIds: Set<string>
  /** Saves the picks; rejects with a message if the full recipes couldn't be loaded. */
  onDone: (picks: Assignment[]) => Promise<void>
  onOpenSettings: () => void
  onCancel: () => void
}

const ANSWERS_KEY = 'larder:weekAnswers'
const HIDDEN_KEY = 'larder:hiddenMeals'

const loadHidden = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

function loadAnswers(defaultDinners: number): WeekAnswers {
  try {
    const saved = JSON.parse(localStorage.getItem(ANSWERS_KEY) ?? 'null') as WeekAnswers | null
    if (saved && DIETS.includes(saved.diet)) return { ...defaultAnswers(defaultDinners), ...saved, dinners: defaultDinners }
  } catch {
    /* ignore */
  }
  return defaultAnswers(defaultDinners)
}

/** "Plan my week": a few questions, then recipe ideas to pick from, then which day each goes on. */
export default function PlanWeek({ week, plan, haveIds, onDone, onCancel, onOpenSettings }: Props) {
  const days = weekDays(week)
  // Days from today on that have no dinner yet (all of them for a future week).
  const freeDays = days.filter((d) => d >= todayKey() && !plan.some((e) => e.date === d && e.meal === 'dinner'))
  const [answers, setAnswers] = useState<WeekAnswers>(() => loadAnswers(Math.max(1, freeDays.length)))
  const [avoidText, setAvoidText] = useState(answers.avoid.join(', '))
  const [useUpText, setUseUpText] = useState(answers.useUp.join(', '))
  const [hidden, setHidden] = useState<string[]>(loadHidden)
  const [step, setStep] = useState<'questions' | 'pick' | 'days'>('questions')
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [page, setPage] = useState(0)
  const spoon = usingSpoonacular()
  const [picked, setPicked] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [assign, setAssign] = useState<Record<string, { date: string; period: MealPeriod }>>({})

  const set = (patch: Partial<WeekAnswers>) => setAnswers((a) => ({ ...a, ...patch }))
  const toggleMood = (m: string) =>
    set({ moods: answers.moods.includes(m) ? answers.moods.filter((x) => x !== m) : [...answers.moods, m] })

  const fetchIdeas = async (append: boolean) => {
    const list = (t: string) => t.split(',').map((a) => a.trim()).filter(Boolean)
    const final = { ...answers, avoid: list(avoidText), useUp: list(useUpText) }
    localStorage.setItem(ANSWERS_KEY, JSON.stringify(final))
    setLoading(true)
    setError(null)
    try {
      // Hidden ids from before Spoonacular were stored without a prefix.
      const base = [...haveIds, ...hidden.map((id) => (id.includes('-') ? id : `mealdb-${id}`))]
      const skip = new Set([...base, ...(append ? ideas.map((m) => m.id) : [])])
      const count = Math.min(14, Math.max(6, final.dinners * 2))
      const nextPage = append ? page + 1 : 0
      setPage(nextPage)
      const found = await suggestIdeas(final, count, skip, nextPage)
      if (!found.length) {
        setError(
          append
            ? 'No more recipes match your answers. Go back and loosen one, like time, goals or how adventurous.'
            : 'No recipes matched. Go back and loosen an answer, like time, goals, how adventurous, or what you avoid.'
        )
      } else if (!append && found.length < final.dinners) {
        setError(`Only ${found.length} recipes matched your answers. Loosen one if you'd like more to choose from.`)
      }
      setIdeas((prev) => (append ? [...prev, ...found] : found))
      if (!append) setPicked([])
      setStep('pick')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const hide = (id: string) => {
    const next = [...hidden, id]
    setHidden(next)
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(next))
    setIdeas((list) => list.filter((m) => m.id !== id))
    setPicked((p) => p.filter((x) => x !== id))
  }

  const togglePick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const goToDays = () => {
    // Put each pick on the next free dinner, then wrap around the week.
    const next: typeof assign = {}
    picked.forEach((id, i) => {
      const date = freeDays[i % Math.max(1, freeDays.length)] ?? days[i % 7]
      next[id] = assign[id] ?? { date, period: 'dinner' }
    })
    setAssign(next)
    setError(null)
    setStep('days')
  }

  const chosen = picked.map((id) => ideas.find((m) => m.id === id)!).filter(Boolean)

  return (
    <div className="screen">
      <header className="bar">
        <button
          className="ghost"
          onClick={() => (step === 'questions' ? onCancel() : setStep(step === 'days' ? 'pick' : 'questions'))}
        >
          {step === 'questions' ? 'Cancel' : '‹ Back'}
        </button>
        <h1 className="bar-title">Plan {weekLabel(week).toLowerCase()}</h1>
        <span />
      </header>

      {step === 'questions' && (
        <>
          {!spoon && (
            <p className="notice small">
              You're using the small free recipe list. Add your free Spoonacular key in{' '}
              <button className="link-btn" onClick={onOpenSettings}>
                Settings
              </button>{' '}
              for many more recipes, cooking times and nutrition goals.
            </p>
          )}
          <section className="question">
            <h2>How many dinners do you want to cook?</h2>
            <div className="stepper big">
              <button onClick={() => set({ dinners: Math.max(1, answers.dinners - 1) })} aria-label="Fewer">
                −
              </button>
              <span>{answers.dinners}</span>
              <button onClick={() => set({ dinners: Math.min(7, answers.dinners + 1) })} aria-label="More">
                +
              </button>
            </div>
          </section>

          <section className="question">
            <h2>Any diet to follow?</h2>
            <div className="chips wrap">
              {DIETS.map((d) => (
                <button key={d} className={`chip ${answers.diet === d ? 'on' : ''}`} onClick={() => set({ diet: d as Diet })}>
                  {d}
                </button>
              ))}
            </div>
          </section>

          <section className="question">
            <h2>What are you in the mood for?</h2>
            <p className="muted small">Pick as many as you like, or none to be surprised.</p>
            <div className="chips wrap">
              {MOODS.map((m) => (
                <button
                  key={m.label}
                  className={`chip ${answers.moods.includes(m.label) ? 'on' : ''}`}
                  onClick={() => toggleMood(m.label)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </section>

          <section className="question">
            <h2>How adventurous?</h2>
            <div className="chips wrap">
              {ADVENTURE.map((a) => (
                <button key={a} className={`chip ${answers.adventure === a ? 'on' : ''}`} onClick={() => set({ adventure: a })}>
                  {a}
                </button>
              ))}
            </div>
            <p className="muted small">
              {answers.adventure === 'Familiar'
                ? spoon
                  ? 'American, Southern, Italian, Mexican and Mediterranean dishes.'
                  : 'American, British, Italian and Mexican dishes.'
                : answers.adventure === 'Some new things'
                  ? 'Adds Chinese, Indian, Japanese, Thai, Korean, Greek, French and more.'
                  : 'Dishes from all over the world.'}{' '}
              Picking a cuisine above overrides this.
            </p>
          </section>

          {spoon && (
            <>
              <section className="question">
                <h2>Most time to cook?</h2>
                <div className="chips wrap">
                  {TIMES.map((t) => (
                    <button key={t} className={`chip ${answers.time === t ? 'on' : ''}`} onClick={() => set({ time: t })}>
                      {t === 'Any' ? 'Any' : `${t} min`}
                    </button>
                  ))}
                </div>
              </section>
              <section className="question">
                <h2>Any nutrition goals?</h2>
                <div className="chips wrap">
                  {GOALS.map((g) => (
                    <button
                      key={g}
                      className={`chip ${answers.goals.includes(g) ? 'on' : ''}`}
                      onClick={() =>
                        set({ goals: answers.goals.includes(g) ? answers.goals.filter((x) => x !== g) : [...answers.goals, g] })
                      }
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <p className="muted small">Per serving: high protein is 30g or more, low carb is 20g or less, low calorie is 500 or less.</p>
              </section>
            </>
          )}

          {!spoon && (
          <section className="question">
            <h2>How much effort?</h2>
            <div className="chips wrap">
              {EFFORT.map((e) => (
                <button key={e} className={`chip ${answers.effort === e ? 'on' : ''}`} onClick={() => set({ effort: e })}>
                  {e}
                </button>
              ))}
            </div>
            <p className="muted small">Easy means fewer ingredients and short instructions.</p>
          </section>
          )}

          <section className="question">
            <h2>Anything you want to use up?</h2>
            <input placeholder="e.g. chicken breast, broccoli" value={useUpText} onChange={(e) => setUseUpText(e.target.value)} />
          </section>

          <section className="question">
            <h2>Anything to avoid?</h2>
            <input placeholder="e.g. mushrooms, olives" value={avoidText} onChange={(e) => setAvoidText(e.target.value)} />
          </section>

          {error && <p className="notice">{error}</p>}
          <button className="primary block" disabled={loading} onClick={() => fetchIdeas(false)}>
            {loading ? 'Finding recipes…' : 'Show me ideas'}
          </button>
        </>
      )}

      {step === 'pick' && (
        <>
          <p className="muted">
            Tap the ones you'd like to cook. <strong>{picked.length}</strong> of {answers.dinners} picked.
          </p>
          <p className="muted small">Tap "Not for me" and that recipe won't be suggested again.</p>
          {error && <p className="notice">{error}</p>}
          <ul className="ideas">
            {ideas.map((m) => (
              <li key={m.id} className={`idea ${picked.includes(m.id) ? 'on' : ''}`} onClick={() => togglePick(m.id)}>
                <img src={m.imageUrl} alt="" loading="lazy" />
                {picked.includes(m.id) && <span className="idea-check">✓</span>}
                <button
                  className="idea-hide"
                  onClick={(e) => {
                    e.stopPropagation()
                    hide(m.id)
                  }}
                >
                  Not for me
                </button>
                <span className="idea-title">{m.title}</span>
                <span className="muted small">{m.subtitle}</span>
                <IdeaBadges badges={m.badges} />
              </li>
            ))}
          </ul>
          {spoon && <Attribution />}
          <button className="ghost block" disabled={loading} onClick={() => fetchIdeas(true)}>
            {loading ? 'Finding more…' : '↻ Show me more ideas'}
          </button>
          <div className="sticky-action">
            <button className="primary block" disabled={!picked.length} onClick={goToDays}>
              Next: choose days ({picked.length})
            </button>
          </div>
        </>
      )}

      {step === 'days' && (
        <>
          <p className="muted">Choose the day and meal for each one.</p>
          <ul className="cards">
            {chosen.map((m) => (
              <li key={m.id} className="card assign">
                <img className="thumb" src={m.imageUrl} alt="" />
                <div className="card-main">
                  <span className="card-title">{m.title}</span>
                  <div className="row selects">
                    <select
                      value={assign[m.id]?.date}
                      onChange={(e) => setAssign((a) => ({ ...a, [m.id]: { ...a[m.id], date: e.target.value } }))}
                    >
                      {days.map((d) => (
                        <option key={d} value={d}>
                          {dayName(d, 'short')} {shortDate(d)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={assign[m.id]?.period}
                      onChange={(e) =>
                        setAssign((a) => ({ ...a, [m.id]: { ...a[m.id], period: e.target.value as MealPeriod } }))
                      }
                    >
                      {MEALS.map((p) => (
                        <option key={p} value={p}>
                          {p[0].toUpperCase() + p.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {error && <p className="notice">{error}</p>}
          <button
            className="primary block"
            disabled={loading}
            onClick={async () => {
              setLoading(true)
              setError(null)
              try {
                await onDone(chosen.map((idea) => ({ idea, date: assign[idea.id].date, period: assign[idea.id].period })))
              } catch (e) {
                setError((e as Error).message)
                setLoading(false)
              }
            }}
          >
            {loading ? 'Saving recipes…' : 'Add to my plan'}
          </button>
          <p className="muted small center">The recipes are saved to your recipe box too.</p>
        </>
      )}
    </div>
  )
}
