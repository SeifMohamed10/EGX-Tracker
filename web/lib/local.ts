'use client'

import { useCallback, useRef, useSyncExternalStore } from 'react'

const listeners = new Map<string, Set<() => void>>()

function subscribe(key: string, callback: () => void) {
  let set = listeners.get(key)
  if (!set) {
    set = new Set()
    listeners.set(key, set)
  }
  set.add(callback)
  const onStorage = (event: StorageEvent) => {
    if (event.key === key) callback()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    set?.delete(callback)
    window.removeEventListener('storage', onStorage)
  }
}

function read<T>(key: string, initial: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? initial : (JSON.parse(raw) as T)
  } catch {
    return initial
  }
}

export function usePersistentState<T>(key: string, initial: T) {
  const initialRef = useRef(initial)
  const subscribeStore = useCallback((callback: () => void) => subscribe(key, callback), [key])
  const getSnapshot = useCallback(() => read(key, initialRef.current), [key])
  const getServerSnapshot = useCallback(() => initialRef.current, [])

  const value = useSyncExternalStore(subscribeStore, getSnapshot, getServerSnapshot)

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, initialRef.current)
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
      try {
        window.localStorage.setItem(key, JSON.stringify(resolved))
      } catch {
        // storage disabled or full - keep the in-memory snapshot on next read
      }
      listeners.get(key)?.forEach((callback) => callback())
    },
    [key],
  )

  return [value, setValue, true] as const
}
