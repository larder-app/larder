import { useEffect, useMemo, useState } from 'react'
import { load, save, requestPersistentStorage, newId } from './lib/store'
import type { LarderData, Meal, PlanEntry, Recipe } from './lib/types'
import { addDays, todayKey, weekStart } from './lib/dates'
import RecipeList from './components/RecipeList'
import RecipeView from './components/RecipeView'
import RecipeEditor from './components/RecipeEditor'
import Backup from './components/Backup'
import WeekPlan from './components/WeekPlan'
import AddToDay from './components/AddToDay'
import AddRecipeToPlan from './components/AddRecipeToPlan'
import Tabs, { type Tab } from './components/Tabs'
import ShoppingList from './components/ShoppingList'
import PlanWeek from './components/PlanWeek'
import { toRecipes, type Idea } from './lib/ideas'
import Pantry from './components/Pantry'

type Screen =
  | { name: 'list' }
  | { name: 'plan' }
  | { name: 'shop' }
  | { name: 'pantry' }
  | { name: 'planWeek' }
  | { name: 'view'; id: string }
  | { name: 'edit'; id: string | null }
  | { name: 'backup' }
  | { name: 'addToDay'; date: string }
  | { name: 'addRecipeToPlan'; id: string }

const TAB_KEY = 'larder:tab'

export default function App() {
  const [data, setData] = useState<LarderData>(load)
  const [tab, setTab] = useState<Tab>(() => {
    const saved = localStorage.getItem(TAB_KEY)
    return saved === 'recipes' || saved === 'shop' || saved === 'pantry' ? saved : 'plan'
  })
  const homeFor = (t: Tab): Screen =>
    t === 'plan' ? { name: 'plan' } : t === 'shop' ? { name: 'shop' } : t === 'pantry' ? { name: 'pantry' } : { name: 'list' }
  const [screen, setScreen] = useState<Screen>(() => homeFor(tab))
  const [week, setWeek] = useState(() => weekStart(todayKey()))

  useEffect(() => {
    save(data)
  }, [data])
  useEffect(() => {
    localStorage.setItem(TAB_KEY, tab)
  }, [tab])
  useEffect(() => {
    requestPersistentStorage()
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  const byId = useMemo(() => new Map(data.recipes.map((r) => [r.id, r])), [data])
  const home = homeFor(tab)
  const goTab = (t: Tab) => {
    setTab(t)
    setScreen(homeFor(t))
  }

  const upsert = (recipe: Recipe) =>
    setData((d) => ({
      ...d,
      recipes: d.recipes.some((r) => r.id === recipe.id)
        ? d.recipes.map((r) => (r.id === recipe.id ? recipe : r))
        : [recipe, ...d.recipes],
    }))

  // Deleting a recipe also takes it off the plan.
  const remove = (id: string) =>
    setData((d) => ({ ...d, recipes: d.recipes.filter((r) => r.id !== id), plan: d.plan.filter((e) => e.recipeId !== id) }))

  const toggleFavorite = (id: string) => {
    const r = byId.get(id)
    if (r) upsert({ ...r, favorite: !r.favorite, updatedAt: Date.now() })
  }

  const [flash, setFlash] = useState<string | null>(null)
  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 5000)
    return () => clearTimeout(t)
  }, [flash])

  /** Save recipes found online to the box (keeping any edits if one is already there). */
  const importIdeas = async (ideas: Idea[]) => {
    const have = new Set(data.recipes.map((r) => r.id))
    const fresh = await toRecipes(ideas.filter((i) => !have.has(i.id)))
    if (fresh.length)
      setData((d) => {
        const ids = new Set(d.recipes.map((r) => r.id))
        return { ...d, recipes: [...fresh.filter((r) => !ids.has(r.id)), ...d.recipes] }
      })
  }

  const addToPlan = (date: string, meal: Meal, choice: { recipeId: string } | { note: string }) => {
    const entry: PlanEntry = {
      id: newId(),
      date,
      meal,
      recipeId: 'recipeId' in choice ? choice.recipeId : null,
      note: 'note' in choice ? choice.note : '',
      servings: null,
      updatedAt: Date.now(),
    }
    setData((d) => ({ ...d, plan: [...d.plan, entry] }))
  }

  const removeFromPlan = (entryId: string) => setData((d) => ({ ...d, plan: d.plan.filter((e) => e.id !== entryId) }))

  const repeatLastWeek = () =>
    setData((d) => {
      const from = addDays(week, -7)
      const copies = d.plan
        .filter((e) => e.date >= from && e.date < week)
        .map((e) => ({ ...e, id: newId(), date: addDays(e.date, 7), updatedAt: Date.now() }))
      return { ...d, plan: [...d.plan, ...copies] }
    })

  const setShopping = (f: (s: LarderData['shopping']) => LarderData['shopping']) =>
    setData((d) => ({ ...d, shopping: f(d.shopping) }))

  const toggleItem = (key: string) =>
    setShopping((s) => {
      const keys = s.checked[week] ?? []
      return { ...s, checked: { ...s.checked, [week]: keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key] } }
    })

  const setServings = (entryId: string, servings: number) =>
    setData((d) => ({
      ...d,
      plan: d.plan.map((e) => (e.id === entryId ? { ...e, servings, updatedAt: Date.now() } : e)),
    }))

  const setLow = (id: string, low: (was: boolean) => boolean) =>
    setData((d) => ({
      ...d,
      pantry: d.pantry.map((p) => (p.id === id ? { ...p, low: low(p.low), updatedAt: Date.now() } : p)),
    }))

  const entryTitle = (e: PlanEntry) => (e.recipeId ? (byId.get(e.recipeId)?.title ?? 'Recipe removed') : e.note)

  const page = (() => {
    switch (screen.name) {
      case 'view': {
        const recipe = byId.get(screen.id)
        if (!recipe) break
        return (
          <RecipeView
            recipe={recipe}
            backLabel={{ plan: 'Plan', shop: 'Shop', pantry: 'Pantry', recipes: 'Recipes' }[tab]}
            onBack={() => setScreen(home)}
            onEdit={() => setScreen({ name: 'edit', id: recipe.id })}
            onToggleFavorite={() => toggleFavorite(recipe.id)}
            onAddToPlan={() => setScreen({ name: 'addRecipeToPlan', id: recipe.id })}
          />
        )
      }
      case 'edit': {
        const recipe = screen.id ? byId.get(screen.id) : undefined
        return (
          <RecipeEditor
            recipe={recipe}
            onCancel={() => setScreen(recipe ? { name: 'view', id: recipe.id } : home)}
            onSave={(r) => {
              upsert(r)
              setScreen({ name: 'view', id: r.id })
            }}
            onDelete={
              recipe
                ? () => {
                    remove(recipe.id)
                    setScreen(home)
                  }
                : undefined
            }
          />
        )
      }
      case 'backup':
        return <Backup data={data} onReplace={setData} onBack={() => setScreen(home)} />
      case 'addToDay':
        return (
          <AddToDay
            date={screen.date}
            recipes={data.recipes}
            onCancel={() => setScreen(home)}
            onNewRecipe={() => setScreen({ name: 'edit', id: null })}
            onPick={(meal, choice) => {
              addToPlan(screen.date, meal, choice)
              setScreen(home)
            }}
            onPickOnline={async (meal, idea) => {
              try {
                await importIdeas([idea])
                addToPlan(screen.date, meal, { recipeId: idea.id })
                setScreen(home)
              } catch (e) {
                setFlash((e as Error).message)
              }
            }}
          />
        )
      case 'addRecipeToPlan': {
        const recipe = byId.get(screen.id)
        if (!recipe) break
        return (
          <AddRecipeToPlan
            recipe={recipe}
            plan={data.plan}
            titleOf={entryTitle}
            onCancel={() => setScreen({ name: 'view', id: recipe.id })}
            onPick={(date, meal) => {
              addToPlan(date, meal, { recipeId: recipe.id })
              setWeek(weekStart(date))
              goTab('plan')
            }}
          />
        )
      }
      case 'shop':
        return (
          <>
            <ShoppingList
              week={week}
              plan={data.plan}
              recipes={byId}
              shopping={data.shopping}
              onWeekChange={setWeek}
              onToggleItem={toggleItem}
              onAddExtra={(text) =>
                setShopping((s) => ({ ...s, extras: [...s.extras, { id: newId(), text, checked: false, updatedAt: Date.now() }] }))
              }
              onToggleExtra={(id) =>
                setShopping((s) => ({
                  ...s,
                  extras: s.extras.map((e) => (e.id === id ? { ...e, checked: !e.checked, updatedAt: Date.now() } : e)),
                }))
              }
              pantry={data.pantry}
              onMarkLow={(id) => setLow(id, () => true)}
              onClearTicked={(bought) =>
                setData((d) => ({
                  ...d,
                  shopping: { checked: { ...d.shopping.checked, [week]: [] }, extras: d.shopping.extras.filter((e) => !e.checked) },
                  pantry: d.pantry.map((p) => (bought.includes(p.id) ? { ...p, low: false, updatedAt: Date.now() } : p)),
                }))
              }
              onServings={setServings}
              onGoToPlan={() => goTab('plan')}
            />
            <Tabs current="shop" onChange={goTab} />
          </>
        )
      case 'planWeek':
        return (
          <PlanWeek
            week={week}
            plan={data.plan}
            haveIds={new Set(data.recipes.map((r) => r.id))}
            onCancel={() => setScreen(home)}
            onOpenSettings={() => setScreen({ name: 'backup' })}
            onDone={async (picks) => {
              await importIdeas(picks.map((p) => p.idea))
              for (const p of picks) addToPlan(p.date, p.period, { recipeId: p.idea.id })
              setScreen(home)
            }}
          />
        )
      case 'pantry':
        return (
          <>
            <Pantry
              pantry={data.pantry}
              onAdd={(names) =>
                setData((d) => ({
                  ...d,
                  pantry: [...d.pantry, ...names.map((name) => ({ id: newId(), name, low: false, updatedAt: Date.now() }))],
                }))
              }
              onToggleLow={(id) => setLow(id, (was) => !was)}
              onRemove={(id) => setData((d) => ({ ...d, pantry: d.pantry.filter((p) => p.id !== id) }))}
            />
            <Tabs current="pantry" onChange={goTab} />
          </>
        )
      case 'plan':
        return (
          <>
            <WeekPlan
              week={week}
              plan={data.plan}
              recipes={byId}
              onWeekChange={setWeek}
              onAdd={(date) => setScreen({ name: 'addToDay', date })}
              onOpenRecipe={(id) => setScreen({ name: 'view', id })}
              onRemove={removeFromPlan}
              onRepeatLastWeek={repeatLastWeek}
              onPlanWeek={() => setScreen({ name: 'planWeek' })}
            />
            <Tabs current="plan" onChange={goTab} />
          </>
        )
    }
    return (
      <>
        <RecipeList
          recipes={data.recipes}
          onOpen={(id) => setScreen({ name: 'view', id })}
          onAdd={() => setScreen({ name: 'edit', id: null })}
          onBackup={() => setScreen({ name: 'backup' })}
          onToggleFavorite={toggleFavorite}
          onPickOnline={async (idea) => {
            try {
              await importIdeas([idea])
              setScreen({ name: 'view', id: idea.id })
            } catch (e) {
              setFlash((e as Error).message)
            }
          }}
        />
        <Tabs current="recipes" onChange={goTab} />
      </>
    )
  })()

  return (
    <>
      {page}
      {flash && (
        <div className="flash" role="alert" onClick={() => setFlash(null)}>
          {flash}
        </div>
      )}
    </>
  )
}
