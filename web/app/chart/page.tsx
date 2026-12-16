'use client'

import { useEffect, useState } from 'react'
import { getHistory, getUniverse, PERIODS, type HistoryData, type Period, type UniverseItem } from '@/lib/api'
import { usePersistentState } from '@/lib/local'
import ChartCandles from '@/components/ChartCandles'
import StockSearch from '@/components/StockSearch'

const WATCH = ['COMI', 'HRHO', 'ABUK', 'TMGH', 'SWDY', 'EAST', 'ETEL', 'AMOC']

export default function Page() {
  const [symbol, setSymbol, storageReady] = usePersistentState<string>('egx.chart.symbol', 'COMI')
  const [typed, setTyped] = useState(symbol)
  const [synced, setSynced] = useState(symbol)
  const [company, setCompany] = useState<{ name: string; logo: string | null } | null>(null)
  const [universeItems, setUniverseItems] = useState<UniverseItem[]>([])
  const [period, setPeriod] = useState<Period>('1y')
  const [ma20, setMa20] = useState(true)
  const [ma50, setMa50] = useState(false)
  const [tick, setTick] = useState(0)
  const [data, setData] = useState<HistoryData | null>(null)
  const [err, setErr] = useState('')

  if (symbol !== synced) {
    setSynced(symbol)
    setTyped(symbol)
  }

  useEffect(() => {
    let alive = true
    getUniverse()
      .then((items) => {
        const hit = items.find((item) => item.ticker === symbol.replace(/^EGX:/, ''))
        if (alive) {
          setUniverseItems(items)
          setCompany(hit ? { name: hit.description, logo: hit.logo } : null)
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [symbol])

  useEffect(() => {
    if (!storageReady) return
    let done = false
    const s = symbol.replace(/^EGX:/, '')
    getHistory(s, period)
      .then((d) => {
        if (done) return
        if (!d.rows || d.rows.length === 0) {
          setData(d)
          setErr('')
          return
        }
        setData(d)
        setErr('')
      })
      .catch((e: unknown) => {
        if (done) return
        setErr(e instanceof Error ? e.message : 'fetch failed')
        setData(null)
      })
    return () => {
      done = true
    }
  }, [symbol, period, tick, storageReady])

  const cleanSymbol = symbol.replace(/^EGX:/, '')
  const q = data?.quote
  const close = q?.close ?? (data?.rows.length ? data.rows[data.rows.length - 1].Close : null)
  const chg = q?.change ?? null
  const up = (chg ?? 0) >= 0
  const bars = data ? `${data.symbol} · ${period} · ${data.rows.length} bars` : ''
  const firstWord = (company?.name ?? '').split(' ')[0].toLowerCase()
  const suggestions = universeItems
    .filter(
      (item) =>
        item.ticker !== cleanSymbol &&
        (item.ticker.startsWith(cleanSymbol.slice(0, 3)) ||
          (firstWord.length > 2 && item.description.toLowerCase().includes(firstWord))),
    )
    .slice(0, 5)
  const suggestionList = suggestions.length ? suggestions.map((s) => s.ticker) : WATCH

  const go = (v: string) => {
    const s = v.trim().replace(/^EGX:/, '')
    if (s) setSymbol(s)
  }
  const opts = WATCH.includes(symbol) ? WATCH : [symbol, ...WATCH]

  const changeText = chg != null ? `${up ? '+' : ''}${chg.toFixed(2)}%` : ''

  return (
    <div className="wrap chart-page">
      <h1>Price chart</h1>

      <section className="stock-head">
        <div className="stock-head-logo">
          {company?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={company.logo} alt={`${cleanSymbol} logo`} />
          ) : (
            <span>{cleanSymbol.slice(0, 2)}</span>
          )}
        </div>
        <div className="stock-head-id">
          <div className="stock-head-name">{company?.name || q?.name || cleanSymbol}</div>
          <div className="stock-head-ticker">{cleanSymbol} · EGX</div>
        </div>
        <div className="stock-head-price">
          <strong>{close != null ? close.toFixed(2) : '—'}</strong>
          <span className={up ? 'up' : 'dn'}>{changeText}</span>
          <small>EGP · last price</small>
        </div>
      </section>

      <div className="ch-bar">
        <div style={{ width: 230 }}>
          <StockSearch
            value={typed}
            onInput={setTyped}
            onSelect={(t) => go(t)}
            onEnter={(t) => go(t)}
            placeholder="Company or ticker"
          />
        </div>
        <select
          value={symbol}
          onChange={(e) => {
            setTyped(e.target.value)
            setSymbol(e.target.value)
          }}
          aria-label="Quick watchlist"
        >
          {opts.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Period">
          {PERIODS.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <label className="ch-lab">
          <input type="checkbox" checked={ma20} onChange={(e) => setMa20(e.target.checked)} /> MA20
        </label>
        <label className="ch-lab">
          <input type="checkbox" checked={ma50} onChange={(e) => setMa50(e.target.checked)} /> MA50
        </label>
        <button className="btn" type="button" onClick={() => setTick(tick + 1)}>
          Refresh
        </button>
      </div>
      <div className="ch-meta">{bars}</div>
      {err ? <p className="off">{err}</p> : null}
      <div className="chart-panel">
        {data && data.rows.length === 0 ? (
          <div className="chart-empty">
            <strong>No history for {cleanSymbol} yet</strong>
            <span>The live quote above still works. Try a related symbol:</span>
            <div className="chips">
              {suggestionList.map((ticker) => (
                <span className="chip" key={ticker} onClick={() => go(ticker)}>
                  {ticker}
                </span>
              ))}
            </div>
          </div>
        ) : data ? (
          <ChartCandles rows={data.rows} ma20={ma20} ma50={ma50} />
        ) : null}
      </div>
      <style>{`
.chart-page { max-width: 1100px; }
.stock-head { display: flex; align-items: center; gap: 14px; padding: 16px; margin-bottom: 12px; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; }
.stock-head-logo { width: 48px; height: 48px; flex: 0 0 48px; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); display: grid; place-items: center; overflow: hidden; font-size: 14px; font-weight: 700; color: var(--muted); }
.stock-head-logo img { width: 100%; height: 100%; object-fit: contain; padding: 4px; }
.stock-head-id { flex: 1; min-width: 0; }
.stock-head-name { font-size: 16px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stock-head-ticker { color: var(--muted); font-size: 12px; margin-top: 3px; font-weight: 600; letter-spacing: 0.5px; }
.stock-head-price { text-align: right; display: flex; flex-direction: column; gap: 2px; }
.stock-head-price strong { font-size: 22px; }
.stock-head-price span { font-size: 13px; font-weight: 600; }
.stock-head-price small { color: var(--muted); font-size: 11px; }
.ch-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.ch-bar select, .ch-bar button { background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 6px; padding: 6px 10px; font-size: 13px; }
.ch-bar button { cursor: pointer; }
.ch-lab { color: var(--muted); font-size: 12px; display: inline-flex; gap: 5px; align-items: center; }
.ch-meta { color: var(--muted); font-size: 12px; margin-bottom: 8px; }
.chart-panel { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 8px; overflow: hidden; }
`}</style>
    </div>
  )
}
