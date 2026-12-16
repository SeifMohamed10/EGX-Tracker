'use client'

import { useEffect, useState } from 'react'

// User-owned data is kept in the browser. Vercel's serverless filesystem is
// ephemeral, so anything written server-side disappears on the next cold start.
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key)
      if (raw !== null) setValue(JSON.parse(raw) as T)
    } catch {
      // ignore corrupt or unavailable storage
    }
    setReady(true)

    const onStorage = (e: StorageEvent) => {
      if (e.key !== key || e.newValue === null) return
      try {
        setValue(JSON.parse(e.newValue) as T)
      } catch {
        // ignore
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key])

  useEffect(() => {
    if (!ready) return
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // storage full or disabled - keep working in memory
    }
  }, [key, value, ready])

  return [value, setValue, ready] as const
}
