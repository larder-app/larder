import { useRef, useState } from 'react'
import { mergeData, parseData } from '../lib/store'
import { getKey, setKey, testKey } from '../lib/spoonacular'
import type { LarderData } from '../lib/types'

type Props = {
  data: LarderData
  onReplace: (d: LarderData) => void
  onBack: () => void
}

export default function Backup({ data, onReplace, onBack }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [key, setKeyText] = useState(getKey())
  const [keyStatus, setKeyStatus] = useState<string | null>(getKey() ? 'Key saved.' : null)
  const [checking, setChecking] = useState(false)

  const saveKey = async () => {
    const before = getKey()
    setKey(key)
    if (!key.trim()) {
      setKeyStatus('Key removed. Larder will use the small free recipe list.')
      return
    }
    setChecking(true)
    try {
      await testKey()
      setKeyStatus('✓ Key works. Plan my week and search now use Spoonacular.')
    } catch (e) {
      setKey(before)
      setKeyStatus((e as Error).message)
    } finally {
      setChecking(false)
    }
  }

  const exportFile = async () => {
    const stamp = new Date().toISOString().slice(0, 10)
    const file = new File([JSON.stringify(data, null, 2)], `larder-backup-${stamp}.json`, { type: 'application/json' })
    // On iPhone the share sheet lets you save to Files or iCloud Drive.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Larder backup' })
        setMessage('Backup shared.')
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    URL.revokeObjectURL(url)
    setMessage('Backup downloaded.')
  }

  const importFile = async (file: File) => {
    try {
      const incoming = parseData(JSON.parse(await file.text()))
      const merged = mergeData(data, incoming)
      const added = merged.recipes.length - data.recipes.length
      onReplace(merged)
      setMessage(`Imported ${incoming.recipes.length} recipes (${added} new).`)
    } catch (e) {
      setMessage(e instanceof SyntaxError ? 'That file could not be read.' : (e as Error).message)
    }
  }

  return (
    <div className="screen">
      <header className="bar">
        <button className="ghost" onClick={onBack}>
          ‹ Back
        </button>
        <h1 className="bar-title">Settings</h1>
        <span />
      </header>

      <h2>Recipe library</h2>
      <p className="small">
        Paste your free{' '}
        <a href="https://spoonacular.com/food-api/console" target="_blank" rel="noreferrer">
          Spoonacular
        </a>{' '}
        key to get many more recipes, cooking times and nutrition. It's saved on this phone only.
      </p>
      <form
        className="key-row"
        onSubmit={(e) => {
          e.preventDefault()
          saveKey()
        }}
      >
        <input
          placeholder="Spoonacular API key"
          value={key}
          onChange={(e) => setKeyText(e.target.value)}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button className="primary" type="submit" disabled={checking}>
          {checking ? 'Checking…' : 'Save'}
        </button>
      </form>
      {keyStatus && <p className="notice small">{keyStatus}</p>}

      <h2>Backup</h2>
      <p>
        Your recipes, meal plan, shopping list and pantry are saved on this phone only. Save a backup file now and then, for example to iCloud Drive, so you
        can restore them on a new phone.
      </p>
      <p className="muted small">
        {data.recipes.length} recipes and {data.plan.length} planned meals saved.
      </p>

      <button className="primary block" onClick={exportFile}>
        Save a backup
      </button>
      <button className="ghost block" onClick={() => fileInput.current?.click()}>
        Restore from a backup
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) importFile(f)
          e.target.value = ''
        }}
      />
      {message && <p className="notice">{message}</p>}
      <p className="muted small">Restoring adds recipes and planned meals from the file and keeps the ones you have.</p>
    </div>
  )
}
