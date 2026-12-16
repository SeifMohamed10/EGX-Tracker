'use client'

import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { getHistory, getQuotes } from '@/lib/api'
import { rsi } from '@/lib/indicators'
import { usePersistentState } from '@/lib/local'
import StockSearch from '@/components/StockSearch'

const WATCH = ['COMI', 'HRHO', 'ABUK', 'TMGH', 'SWDY', 'EAST', 'ETEL', 'AMOC']

const KIND_LABELS: Record<string, string> = {
  price_above: 'Price rises above',
  price_below: 'Price falls below',
  pct_above: 'Day change above %',
  pct_below: 'Day change below %',
  rsi_above: 'RSI14 above',
  rsi_below: 'RSI14 below',
}

const card: CSSProperties = {
  background: 'var(--panel)',
  border: '1px solid var(--line)',
  borderRadius: 8,
  padding: 14,
  marginBottom: 14,
}
const chip: CSSProperties = {
  display: 'inline-block',
  border: '1px solid var(--line)',
  borderRadius: 999,
  padding: '2px 8px',
  fontSize: 12,
  margin: '2px 4px 2px 0',
}
const muted: CSSProperties = { color: 'var(--muted)', fontSize: 12 }
const cell: CSSProperties = { padding: '4px 8px', borderBottom: '1px solid var(--line)' }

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

const kindLabel = (kind: string) => KIND_LABELS[kind] ?? kind
const nextId = (items: { id: number }[]) => items.reduce((max, item) => Math.max(max, item.id), 0) + 1

const defaultTarget = (sym: string, map: Record<string, QuoteLite>) => {
  const q = map[sym]
  return q && q.close !== null ? String(q.close) : '100'
}

const currentTxt = (row: LocalAlert, map: Record<string, QuoteLite>) => {
  const q = map[row.symbol]
  if (!q) return '-'
  const val = row.kind.startsWith('rsi') ? q.rsi : row.kind.startsWith('pct') ? q.change : q.close
  if (val == null) return '-'
  return `now ${Number(val).toFixed(2)}`
}

function evaluateLocal(list: LocalAlert[], map: Record<string, QuoteLite>): LocalAlert[] {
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

export default function AlertsPage() {
  const [alerts, setAlerts, storageReady] = usePersistentState<LocalAlert[]>('egx.alerts.v1', [])
  const [quotes, setQuotes] = useState<Record<string, QuoteLite>>({})
  const [busy, setBusy] = useState(true)
  const [err, setErr] = useState('')
  const [symbol, setSymbol] = useState(WATCH[0])
  const [kind, setKind] = useState('price_above')
  const [target, setTarget] = useState('100')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!storageReady) return
    let done = false
    const syms = Array.from(new Set([...WATCH, ...alerts.map((a) => a.symbol)]))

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
              // leave RSI unavailable for this symbol
            }
          }),
        )
        if (done) return
        setQuotes(map)
        setTarget(defaultTarget(symbol, map))
        setAlerts((prev) => evaluateLocal(prev, map))
        setErr('')
      } catch {
        if (!done) setErr('price feed unavailable')
      } finally {
        if (!done) setBusy(false)
      }
    }

    void run()
    const timer = setInterval(() => void run(), 20000)
    return () => {
      done = true
      clearInterval(timer)
    }
  }, [alerts, storageReady, symbol, setAlerts])

  const pickSymbol = (sym: string) => {
    const clean = sym.trim().toUpperCase().replace('EGX:', '')
    setSymbol(clean)
    setTarget(defaultTarget(clean, quotes))
  }

  const handleSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const sym = symbol.trim().toUpperCase().replace('EGX:', '')
    const tn = Number(target)
    if (!sym || !Number.isFinite(tn) || tn <= 0) {
      setErr('symbol and a target above zero are required')
      return
    }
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
    pickSymbol(WATCH[0])
    setKind('price_above')
    setNote('')
    setErr('')
  }

  const remove = (id: number) => setAlerts((prev) => prev.filter((a) => a.id !== id))
  const clearTriggered = () => setAlerts((prev) => prev.filter((a) => a.active))

  const active = alerts.filter((a) => a.active === 1)
  const triggered = alerts.filter((a) => a.active === 0).slice(0, 20)

  return (
    <main>
      <h1>Alerts</h1>
      {busy ? <p style={muted}>Checking prices…</p> : null}
      {err ? <p style={muted}>{err}</p> : null}

      <section style={card}>
        <h2>New alert</h2>
        <span style={chip}>checked every 20 seconds</span>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 8 }}>
            <div style={muted}>Symbol</div>
            <StockSearch
              value={symbol}
              onSelect={(t) => pickSymbol(t)}
              onEnter={(t) => pickSymbol(t)}
              placeholder="Company or ticker"
            />
          </div>
          <div style={{ marginBottom: 8 }}>
            <div style={muted}>Condition</div>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(KIND_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div style={{ marginBottom: 8 }}>
            <div style={muted}>Target</div>
            <input type="number" step="0.01" value={target} onChange={(e) => setTarget(e.target.value)} />
          </div>
          <div style={{ marginBottom: 8 }}>
            <div style={muted}>Note</div>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button type="submit">Add alert</button>
          <p style={muted}>Alerts are saved in this browser and checked while this page is open.</p>
        </form>
      </section>

      <section style={card}>
        <h2>Active alerts</h2>
        {active.length === 0 ? (
          <p style={muted}>No active alerts.</p>
        ) : (
          active.map((row) => (
            <div key={row.id} style={{ marginBottom: 10 }}>
              <div>
                <b>{row.symbol}</b> - {kindLabel(row.kind)} <b>{String(row.target)}</b> ({currentTxt(row, quotes)})
                <button style={{ marginLeft: 8 }} onClick={() => remove(row.id)}>
                  Remove
                </button>
              </div>
              <div style={muted}>{row.note || ' '}</div>
            </div>
          ))
        )}
      </section>

      <section style={card}>
        <h2>Alert history</h2>
        {triggered.length === 0 ? (
          <p style={muted}>Nothing triggered yet.</p>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th style={cell}>Symbol</th>
                  <th style={cell}>Kind</th>
                  <th style={cell}>Target</th>
                  <th style={cell}>Triggered value</th>
                  <th style={cell}>Triggered at</th>
                </tr>
              </thead>
              <tbody>
                {triggered.map((row) => (
                  <tr key={row.id}>
                    <td style={cell}>{row.symbol}</td>
                    <td style={cell}>{kindLabel(row.kind)}</td>
                    <td style={cell}>{String(row.target)}</td>
                    <td style={cell}>{row.triggered_value === null ? '-' : String(row.triggered_value)}</td>
                    <td style={cell}>{row.triggered_at ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button style={{ marginTop: 8 }} onClick={clearTriggered}>
              Clear triggered history
            </button>
          </>
        )}
      </section>
    </main>
  )
}
