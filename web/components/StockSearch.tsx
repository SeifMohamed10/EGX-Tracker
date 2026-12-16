'use client'

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { getUniverse, type UniverseItem } from '@/lib/api'

type Props = {
  value: string
  onSelect: (ticker: string) => void
  onInput?: (text: string) => void
  onEnter?: (text: string) => void
  placeholder?: string
  id?: string
  style?: CSSProperties
  className?: string
}

const normalize = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

function rank(item: UniverseItem, q: string): number {
  const ticker = normalize(item.ticker)
  const name = normalize(item.description || '')
  if (!q) return 0
  if (ticker === q) return 10
  if (ticker.startsWith(q)) return 9
  if (name.startsWith(q)) return 8
  if (name.split(' ').some((word) => word.startsWith(q))) return 7
  if (name.includes(q)) return 6
  if (ticker.includes(q)) return 5
  return 0
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  if (!q) return <>{text}</>
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  )
}

export default function StockSearch({
  value,
  onSelect,
  onInput,
  onEnter,
  placeholder = 'Search company or ticker',
  id,
  style,
  className = '',
}: Props) {
  const [draft, setDraft] = useState(value)
  const [items, setItems] = useState<UniverseItem[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  useEffect(() => {
    setDraft(value)
  }, [value])

  useEffect(() => {
    let alive = true
    getUniverse()
      .then((list) => {
        if (!alive) return
        setItems(list)
        setStatus('ready')
      })
      .catch(() => {
        if (alive) setStatus('error')
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  const q = normalize(draft)
  const matches = useMemo(() => {
    if (!q) return []
    return items
      .map((item) => ({ item, score: rank(item, q) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.item.ticker.localeCompare(b.item.ticker))
      .slice(0, 8)
      .map((entry) => entry.item)
  }, [items, q])

  // Highlight the best match so Enter behaves like picking the first result.
  useEffect(() => {
    setActive(matches.length ? 0 : -1)
  }, [q, items.length])

  const choose = (item: UniverseItem) => {
    setDraft(item.ticker)
    onInput?.(item.ticker)
    onSelect(item.ticker)
    setOpen(false)
    setActive(-1)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      setActive((i) => (matches.length ? Math.min(i + 1, matches.length - 1) : -1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? -1 : i - 1))
    } else if (e.key === 'Enter') {
      if (open && active >= 0 && matches[active]) {
        e.preventDefault()
        e.stopPropagation()
        choose(matches[active])
      } else {
        setOpen(false)
        if (onEnter && draft.trim()) {
          e.preventDefault()
          e.stopPropagation()
          onEnter(draft.trim().toUpperCase())
        }
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    }
  }

  return (
    <div ref={rootRef} className={`stocksearch ${className}`} style={style}>
      <input
        id={id}
        className="ss-input"
        value={draft}
        onChange={(e) => {
          const text = e.target.value
          setDraft(text)
          onInput?.(text)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      />
      {open && q ? (
        <div className="ss-menu" id={listId} role="listbox">
          {status === 'loading' ? <div className="ss-empty">Loading stocks…</div> : null}
          {status === 'error' ? (
            <div className="ss-empty">Stock list unavailable — you can still type a ticker.</div>
          ) : null}
          {status === 'ready' && matches.length === 0 ? (
            <div className="ss-empty">No match for “{draft}”. Press Enter to use it as a ticker.</div>
          ) : null}
          {matches.map((item, i) => (
            <div
              key={item.ticker}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`ss-option${i === active ? ' active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(item)
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="ss-logo">
                {item.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.logo} alt="" loading="lazy" />
                ) : (
                  <span>{item.ticker.slice(0, 1)}</span>
                )}
              </span>
              <span className="ss-name">
                <Highlight text={item.description || item.ticker} query={draft} />
              </span>
              <span className="ss-tk">
                <Highlight text={item.ticker} query={draft} />
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
