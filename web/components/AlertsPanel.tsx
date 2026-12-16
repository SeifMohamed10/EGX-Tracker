'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getHistory, getQuotes } from '@/lib/api'
import { rsi } from '@/lib/indicators'
import { usePersistentState } from '@/lib/local'

const KINDS: Array<[string, string]> = [
  ['price_above', 'Price above'],
  ['price_below', 'Price below'],
  ['pct_above', 'Day change above %'],
  ['pct_below', 'Day change below %'],
  ['rsi_above', 'RSI14 above'],
  ['rsi_below', 'RSI14 below'],
]

type LocalAlert = {
  id: number
  symbol: string
  kind: string
  target: number
  note: string
  active: number
  created_at: string | null
  triggered_at: string | null
  triggered_value: number | null
}

type QuoteLite = { close: number | null; change: number | null; rsi?: number | null }

const label = (kind: string) => KINDS.find(([k]) => k === kind)?.[1] ?? kind
const nextId = (items: { id: number }[]) => items.reduce((max, item) => Math.max(max, item.id), 0) + 1

function evaluate(list: LocalAlert[], map: Record<string, QuoteLite>): LocalAlert[] {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  let changed = false
  const next = list.map((alert) => {
    if (!alert.active) return alert
    const q = map[alert.symbol]
    if (!q) return alert
    let value: number | null = null
    if (alert.kind.startsWith('price')) value = q.close
    else if (alert.kind.startsWith('pct')) value = q.change
    else if (alert.kind.startsWith('rsi')) value = q.rsi ?? null
    if (value === null) return alert
    const met = alert.kind.endsWith('_above') ? value >= alert.target : value <= alert.target
    if (!met) return alert
    changed = true
    return { ...alert, active: 0, triggered_at: now, triggered_value: value }
  })
  return changed ? next : list
}

export default function AlertsPanel({ symbol }: { symbol: string }) {
  const [alerts, setAlerts, ready] = usePersistentState<LocalAlert[]>('egx.alerts.v1', [])
  const [quotes, setQuotes] = useState<Record<string, QuoteLite>>({})
  const [kind, setKind] = useState('price_above')
  const [target, setTarget] = useState('')
  const [note, setNote] = useState('')
  const targetRef = useRef(target)
  targetRef.current = target

  useEffect(() => {
    if (!ready || !symbol) return
    let done = false
    const syms = Array.from(new Set([symbol, ...alerts.map((a) => a.symbol)]))

    const run = async () => {
      try {
        const res = await getQuotes(syms.join(','))
        const map: Record<string, QuoteLite> = {}
        for (const q of res.rows ?? []) {
          const key = (q.ticker ?? q.symbol ?? '').toUpperCase().replace('EGX:', '')
          if (!key) continue
          map[key] = {
            close: typeof q.close === 'number' && Number.isFinite(q.close) ? q.close : null,
            change: typeof q.change === 'number' && Number.isFinite(q.change) ? q.change : null,
          }
        }
        const rsiSyms = Array.from(
          new Set(alerts.filter((a) => a.active && a.kind.startsWith('rsi')).map((a) => a.symbol)),
        )
        await Promise.all(
          rsiSyms.map(async (sym) => {
            try {
              const hist = await getHistory(sym, '3mo')
              const values = (hist.rows ?? [])
                .map((r) => r.Close)
                .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
              map[sym] = { ...(map[sym] ?? { close: null, change: null }), rsi: rsi(values, 14) }
            } catch {
              // RSI stays unavailable for this symbol
            }
          }),
        )
        if (done) return
        setQuotes(map)
        if (!targetRef.current) {
          const q = map[symbol]
          if (q?.close != null) {
            targetRef.current = String(q.close)
            setTarget(String(q.close))
          }
        }
        setAlerts((prev) => evaluate(prev, map))
      } catch {
        // price feed unavailable - keep the saved alerts visible
      }
    }

    void run()
    const timer = setInterval(() => void run(), 20000)
    return () => {
      done = true
      clearInterval(timer)
    }
  }, [alerts, ready, symbol, setAlerts])

  const add = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const sym = symbol.trim().toUpperCase().replace('EGX:', '')
    const tn = Number(target)
    if (!sym || !Number.isFinite(tn) || tn <= 0) return
    setAlerts((prev) => [
      ...prev,
      {
        id: nextId(prev),
        symbol: sym,
        kind,
        target: tn,
        note: note.trim(),
        active: 1,
        created_at: new Date().toISOString(),
        triggered_at: null,
        triggered_value: null,
      },
    ])
    setNote('')
  }

  const active = alerts.filter((a) => a.active === 1)
  const history = alerts.filter((a) => a.active === 0).slice(-4).reverse()
  const current = quotes[symbol]
  const last = current?.close

  return (
    <section className="detail-card">
      <div className="card-head">
        <h2>Price alerts</h2>
        <span className="card-tag">saved in this browser</span>
      </div>

      <form className="alert-form" onSubmit={add}>
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Alert condition">
          {KINDS.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <input
          type="number"
          step="0.01"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="Target"
          aria-label="Alert target"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional)"
          aria-label="Alert note"
        />
        <button type="submit">Add</button>
      </form>
      <p className="card-muted">
        For {symbol} · last {last != null ? last.toFixed(2) : '—'} EGP
      </p>

      <h3>Active ({active.length})</h3>
      {active.length === 0 ? (
        <p className="card-muted">No active alerts.</p>
      ) : (
        <ul className="mini-list">
          {active.map((a) => (
            <li key={a.id}>
              <span>
                <b>{a.symbol}</b> {label(a.kind)} <b>{a.target}</b>
                {a.note ? ` · ${a.note}` : ''}
              </span>
              <button type="button" onClick={() => setAlerts((prev) => prev.filter((x) => x.id !== a.id))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {history.length ? (
        <>
          <h3>Triggered</h3>
          <ul className="mini-list">
            {history.map((a) => (
              <li key={a.id}>
                <span>
                  <b>{a.symbol}</b> {label(a.kind)} {a.target} → {a.triggered_value?.toFixed(2)}
                </span>
                <button type="button" onClick={() => setAlerts((prev) => prev.filter((x) => x.id !== a.id))}>
                  Clear
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  )
}
