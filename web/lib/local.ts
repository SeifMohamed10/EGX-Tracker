'use client'

import { useCallback, useRef, useSyncExternalStore } from 'react'

const listeners = new Map<string, Set<() => void>>()
// useSyncExternalStore requires getSnapshot to return a stable value between
// calls, so parsed values are cached here instead of re-reading storage each time.
const snapshots = new Map<string, unknown>()

function subscribe(key: string, callback: () => void) {
  let set = listeners.get(key)
  if (!set) {
    set = new Set()
    listeners.set(key, set)
  }
  set.add(callback)
  const onStorage = (event: StorageEvent) => {
    if (event.key === key) {
      snapshots.delete(key)
      callback()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    set?.delete(callback)
    window.removeEventListener('storage', onStorage)
  }
}

function read<T>(key: string, initial: T): T {
  if (typeof window === 'undefined') return initial
  if (snapshots.has(key)) return snapshots.get(key) as T
  let value: T
  try {
    const raw = window.localStorage.getItem(key)
    value = raw === null ? initial : (JSON.parse(raw) as T)
  } catch {
    value = initial
  }
  snapshots.set(key, value)
  return value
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
      snapshots.set(key, resolved)
      try {
        window.localStorage.setItem(key, JSON.stringify(resolved))
      } catch {
        // storage disabled or full - the cached snapshot still works this session
      }
      listeners.get(key)?.forEach((callback) => callback())
    },
    [key],
  )

  return [value, setValue, true] as const
}
