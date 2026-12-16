'use client'

import { useEffect, useState } from 'react'
import type { QuoteRow, SparkRow } from '@/lib/api'
import { getQuotes, getSparks, getUniverse } from '@/lib/api'
import { usePersistentState } from '@/lib/local'
import StatusBanner from '@/components/StatusBanner'
import StockSearch from '@/components/StockSearch'
import WatchlistTable from '@/components/WatchlistTable'

const WATCHLIST = ['COMI', 'HRHO', 'ABUK', 'TMGH', 'SWDY', 'EAST', 'ETEL', 'AMOC']

export default function Home() {
  const [rows, setRows] = useState<QuoteRow[]>([])
  const [sparks, setSparks] = useState<Record<string, number[]>>({})
  const [offline, setOffline] = useState(false)
  const [customs, setCustoms, storageReady] = usePersistentState<string[]>('egx.watchlist.v1', [])
  const [input, setInput] = useState('')
  const [msg, setMsg] = useState('')
  const [logos, setLogos] = useState<Record<string, string | null>>({})

  useEffect(() => {
    let alive = true
    getUniverse()
      .then((items) => {
        if (!alive) return
        const map: Record<string, string | null> = {}
        for (const item of items) map[item.ticker] = item.logo
        setLogos(map)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!storageReady) return
    let alive = true
    const load = async () => {
      const list = Array.from(new Set([...WATCHLIST, ...customs]))
      const [qRes, sRes] = await Promise.allSettled([
        getQuotes(list.join(',')),
        getSparks(list),
      ])
      if (qRes.status === 'fulfilled') {
        if (!alive) return
        setRows((qRes.value.rows ?? []) as QuoteRow[])
        setOffline(false)
      } else if (alive) {
        setOffline(true)
      }
      if (sRes.status === 'fulfilled') {
        const map: Record<string, number[]> = {}
        for (const r of (sRes.value.rows ?? []) as SparkRow[]) map[r.ticker] = r.spark ?? []
        if (alive) setSparks(map)
      } else if (alive) {
        setOffline(true)
      }
    }
    load()
    const t = setInterval(load, 20000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [customs, storageReady])

  const addSymbol = async (raw: string) => {
    const sym = raw.trim().toUpperCase()
    if (!sym) {
      setMsg('Enter a ticker first.')
      return
    }
    if (customs.includes(sym) || WATCHLIST.includes(sym)) {
      setMsg(`${sym} is already in your list.`)
      return
    }
    try {
      const quotes = await getQuotes(sym)
      const row = (quotes.rows ?? []).find((r) =>
        (r.ticker ?? r.symbol ?? '').toUpperCase().replace('EGX:', '') === sym,
      )
      if (!row || !Number.isFinite(row.close)) {
        setMsg(`'${sym}' was not found on EGX. Check the symbol.`)
        return
      }
      setCustoms((prev) => (prev.includes(sym) ? prev : [...prev, sym]))
      setInput('')
      setMsg(`Added ${sym} — last ${row.close?.toFixed(2) ?? '-'} EGP. Saved in this browser.`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not check that symbol.')
    }
  }

  const handleRemove = (sym: string) => {
    setCustoms((prev) => prev.filter((s) => s !== sym))
    setMsg(`Removed ${sym}.`)
  }

  return (
    <main className="wrap">
      <h1>EGX Watchlist</h1>
      <StatusBanner />
      {offline && <div className="off">Backend not reachable on /api</div>}
      <WatchlistTable rows={rows} sparks={sparks} logos={logos} />
      <section className="addsym">
        <h2>Add to watchlist</h2>
        <div className="addrow">
          <StockSearch
            value={input}
            onInput={setInput}
            onSelect={(t) => void addSymbol(t)}
            onEnter={(t) => void addSymbol(t)}
            placeholder="Search company or ticker — e.g. Commercial International / COMI"
          />
          <button className="btn" onClick={() => void addSymbol(input)}>Add</button>
        </div>
        <div className="hint">
          {msg || 'Your watchlist is saved in this browser and survives refreshes.'}
        </div>
        {customs.length > 0 ? (
          <div className="chips">
            {customs.map((s) => (
              <span className="chip" key={s}>
                {s}
                <button aria-label={'Remove ' + s} onClick={() => void handleRemove(s)}>
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  )
}
