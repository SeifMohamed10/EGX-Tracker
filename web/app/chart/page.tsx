'use client'

import { useEffect, useState } from 'react'
import {
  getAnalysis,
  getHistory,
  getNews,
  getSignals,
  getUniverse,
  PERIODS,
  type AnalysisData,
  type HistoryData,
  type NewsData,
  type Period,
  type SignalsData,
  type UniverseItem,
} from '@/lib/api'
import { usePersistentState } from '@/lib/local'
import AlertsPanel from '@/components/AlertsPanel'
import ChartCandles from '@/components/ChartCandles'
import StockSearch from '@/components/StockSearch'

const WATCH = ['COMI', 'HRHO', 'ABUK', 'TMGH', 'SWDY', 'EAST', 'ETEL', 'AMOC']

const num = (value: unknown, digits = 2): string => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return value.toFixed(digits)
}

const big = (value: unknown): string => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  if (value >= 1_000_000_000) return (value / 1_000_000_000).toFixed(2) + 'B'
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(2) + 'M'
  if (value >= 1_000) return (value / 1_000).toFixed(1) + 'K'
  return value.toFixed(0)
}

function sentimentClass(value: unknown): string {
  if (typeof value !== 'number') return 'muted'
  if (value > 0.05) return 'up'
  if (value < -0.05) return 'dn'
  return 'muted'
}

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
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null)
  const [signals, setSignals] = useState<SignalsData | null>(null)
  const [news, setNews] = useState<NewsData | null>(null)
  const [err, setErr] = useState('')

  if (symbol !== synced) {
    setSynced(symbol)
    setTyped(symbol)
  }

  const cleanSymbol = symbol.replace(/^EGX:/, '')

  useEffect(() => {
    let alive = true
    getUniverse()
      .then((items) => {
        const hit = items.find((item) => item.ticker === cleanSymbol)
        if (alive) {
          setUniverseItems(items)
          setCompany(hit ? { name: hit.description, logo: hit.logo } : null)
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [cleanSymbol])

  useEffect(() => {
    if (!storageReady || !cleanSymbol) return
    let done = false
    getHistory(cleanSymbol, period)
      .then((d) => {
        if (done) return
        setData(d)
        setErr('')
      })
      .catch((e: unknown) => {
        if (done) return
        setErr(e instanceof Error ? e.message : 'chart unavailable')
        setData(null)
      })
    return () => {
      done = true
    }
  }, [cleanSymbol, period, tick, storageReady])

  useEffect(() => {
    if (!storageReady || !cleanSymbol) return
    let done = false
    Promise.allSettled([
      getAnalysis(cleanSymbol),
      getSignals(cleanSymbol, period),
      getNews(cleanSymbol),
    ]).then((results) => {
      if (done) return
      setAnalysis(results[0].status === 'fulfilled' ? results[0].value : null)
      setSignals(results[1].status === 'fulfilled' ? results[1].value : null)
      setNews(results[2].status === 'fulfilled' ? results[2].value : null)
    })
    return () => {
      done = true
    }
  }, [cleanSymbol, period, storageReady])

  const q = data?.quote
  const close = q?.close ?? (data?.rows.length ? data.rows[data.rows.length - 1].Close : null)
  const chg = q?.change ?? null
  const up = (chg ?? 0) >= 0
  const bars = data ? `${data.symbol} · ${period} · ${data.rows.length} bars` : ''
  const changeText = chg != null ? `${up ? '+' : ''}${chg.toFixed(2)}%` : ''
  const verdict = analysis?.verdict
  const tech = analysis?.technical
  const newsRows = (news?.rows ?? []).slice(0, 5)
  const detected = (signals?.signals ?? []).slice(0, 3)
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

  const go = (value: string) => {
    const next = value.trim().replace(/^EGX:/, '')
    if (next) setSymbol(next)
  }

  return (
    <div className="wrap chart-page">
      <h1>Stock overview</h1>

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
            onSelect={go}
            onEnter={go}
            placeholder="Company or ticker"
          />
        </div>
        <select value={symbol} onChange={(e) => go(e.target.value)} aria-label="Quick watchlist">
          {WATCH.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Period">
          {PERIODS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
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

      <div className="detail-grid">
        <section className="detail-card">
          <div className="card-head">
            <h2>Price details</h2>
            <span className="card-tag">live-ish feed</span>
          </div>
          <div className="stat-grid">
            <div><span>Last</span><strong>{num(q?.close)}</strong></div>
            <div><span>Change</span><strong className={up ? 'up' : 'dn'}>{num(q?.change_abs)}</strong></div>
            <div><span>Open</span><strong>{num(q?.open)}</strong></div>
            <div><span>Day high</span><strong>{num(q?.high)}</strong></div>
            <div><span>Day low</span><strong>{num(q?.low)}</strong></div>
            <div><span>Prev close</span><strong>{num(q?.prev_close)}</strong></div>
            <div><span>Volume</span><strong>{big(q?.volume)}</strong></div>
            <div><span>Market cap</span><strong>{big(q?.market_cap_basic)}</strong></div>
          </div>
        </section>

        <section className="detail-card">
          <div className="card-head">
            <h2>Analysis</h2>
            {verdict?.label ? <span className="card-tag">{verdict.label}</span> : null}
          </div>
          {verdict ? (
            <>
              <p className="verdict-score">
                Score <strong className={sentimentClass(verdict.score)}>{num(verdict.score)}</strong>
              </p>
              <ul className="mini-list">
                {(verdict.reasons ?? []).slice(0, 4).map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="card-muted">No verdict available for this symbol.</p>
          )}
          <div className="stat-grid compact">
            <div><span>Bullish</span><strong className="up">{num(tech?.bull, 0)}</strong></div>
            <div><span>Bearish</span><strong className="dn">{num(tech?.bear, 0)}</strong></div>
            <div><span>RSI14</span><strong>{num(tech?.rsi, 1)}</strong></div>
            <div><span>Trend</span><strong>{tech?.trend_label ?? '—'}</strong></div>
          </div>
        </section>

        <section className="detail-card">
          <div className="card-head">
            <h2>Levels & signals</h2>
            <span className="card-tag">{detected.length} recent</span>
          </div>
          <p className="card-muted">Support</p>
          <div className="chips">
            {(signals?.support ?? []).length ? (
              signals?.support?.map((value, i) => (
                <span className="chip up" key={i}>{num(value)}</span>
              ))
            ) : (
              <span className="card-muted">none</span>
            )}
          </div>
          <p className="card-muted">Resistance</p>
          <div className="chips">
            {(signals?.resistance ?? []).length ? (
              signals?.resistance?.map((value, i) => (
                <span className="chip dn" key={i}>{num(value)}</span>
              ))
            ) : (
              <span className="card-muted">none</span>
            )}
          </div>
          {detected.length ? (
            <ul className="mini-list">
              {detected.map((sig, i) => (
                <li key={i}>
                  <span className={sig.direction === 'bullish' ? 'up' : sig.direction === 'bearish' ? 'dn' : 'muted'}>
                    {sig.type}
                  </span>
                  <small>{sig.detail}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card-muted">No signals detected.</p>
          )}
        </section>

        <AlertsPanel symbol={cleanSymbol} />

        <section className="detail-card wide">
          <div className="card-head">
            <h2>Company news</h2>
            {news?.summary?.n ? (
              <span className="card-tag">
                {news.summary.positive ?? 0} positive · {news.summary.negative ?? 0} negative
              </span>
            ) : null}
          </div>
          {newsRows.length ? (
            <ul className="news-list">
              {newsRows.map((item, i) => (
                <li key={i}>
                  <span className={sentimentClass(item.compound)}>
                    {typeof item.compound === 'number' ? (item.compound > 0 ? '+' : '') + item.compound.toFixed(2) : '—'}
                  </span>
                  <div>
                    {item.url ? (
                      <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
                    ) : (
                      <span>{item.title}</span>
                    )}
                    <small>{item.source ?? '—'} {item.published ? `· ${item.published}` : ''}</small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card-muted">No recent headlines for this symbol.</p>
          )}
        </section>
      </div>

      <style>{`
.chart-page { max-width: 1180px; }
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
.ch-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; position: relative; z-index: 30; }
.ch-bar select { background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 6px; padding: 6px 10px; font-size: 13px; }
.ch-lab { color: var(--muted); font-size: 12px; display: inline-flex; gap: 5px; align-items: center; }
.ch-meta { color: var(--muted); font-size: 12px; margin-bottom: 8px; }
.chart-panel { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 8px; overflow: hidden; position: relative; z-index: 1; }
`}</style>
    </div>
  )
}
