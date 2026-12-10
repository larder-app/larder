import { useEffect, useMemo, useState } from 'react'
import { load, save, requestPersistentStorage } from './lib/store'
import type { LarderData, Recipe } from './lib/types'
import RecipeList from './components/RecipeList'
import RecipeView from './components/RecipeView'
import RecipeEditor from './components/RecipeEditor'
import Backup from './components/Backup'

type Screen =
  | { name: 'list' }
  | { name: 'view'; id: string }
  | { name: 'edit'; id: string | null }
  | { name: 'backup' }

export default function App() {
  const [data, setData] = useState<LarderData>(load)
  const [screen, setScreen] = useState<Screen>({ name: 'list' })

  useEffect(() => {
    save(data)
  }, [data])
  useEffect(() => {
    requestPersistentStorage()
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  const byId = useMemo(() => new Map(data.recipes.map((r) => [r.id, r])), [data])

  const upsert = (recipe: Recipe) =>
    setData((d) => ({
      ...d,
      recipes: d.recipes.some((r) => r.id === recipe.id)
        ? d.recipes.map((r) => (r.id === recipe.id ? recipe : r))
        : [recipe, ...d.recipes],
    }))

  const remove = (id: string) => setData((d) => ({ ...d, recipes: d.recipes.filter((r) => r.id !== id) }))

  const toggleFavorite = (id: string) => {
    const r = byId.get(id)
    if (r) upsert({ ...r, favorite: !r.favorite, updatedAt: Date.now() })
  }

  switch (screen.name) {
    case 'view': {
      const recipe = byId.get(screen.id)
      if (!recipe) break
      return (
        <RecipeView
          recipe={recipe}
          onBack={() => setScreen({ name: 'list' })}
          onEdit={() => setScreen({ name: 'edit', id: recipe.id })}
          onToggleFavorite={() => toggleFavorite(recipe.id)}
        />
      )
    }
    case 'edit': {
      const recipe = screen.id ? byId.get(screen.id) : undefined
      return (
        <RecipeEditor
          recipe={recipe}
          onCancel={() => setScreen(recipe ? { name: 'view', id: recipe.id } : { name: 'list' })}
          onSave={(r) => {
            upsert(r)
            setScreen({ name: 'view', id: r.id })
          }}
          onDelete={
            recipe
              ? () => {
                  remove(recipe.id)
                  setScreen({ name: 'list' })
                }
              : undefined
          }
        />
      )
    }
    case 'backup':
      return <Backup data={data} onReplace={setData} onBack={() => setScreen({ name: 'list' })} />
  }

  return (
    <RecipeList
      recipes={data.recipes}
      onOpen={(id) => setScreen({ name: 'view', id })}
      onAdd={() => setScreen({ name: 'edit', id: null })}
      onBackup={() => setScreen({ name: 'backup' })}
      onToggleFavorite={toggleFavorite}
    />
  )
}
