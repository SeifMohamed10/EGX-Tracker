# EGX Tracker — 100% Vercel (free, no credit card needed)

The Next.js site and the Python FastAPI API are deployed together in **one Vercel project**
using Vercel Services (Beta, available on the free Hobby plan). No Render account and no
credit card are required.

## Deploy

1. Go to <https://vercel.com/new> and sign in with GitHub.
2. Import `SeifMohamed10/EGX-Tracker`.
3. **Root Directory: leave it at the repository root** (the `vercel.json` is there).
4. Framework preset: let Vercel auto-detect, or pick "Other" — `vercel.json` defines both builds.
5. Click **Deploy**. No environment variables are required.

## What the configuration does

Root `vercel.json` declares two Vercel Services:

| Service | Root | What it is |
|---|---|---|
| `web` | `web/` | Next.js website (/, /chart, /signals, /alerts, /portfolio, /backtest, /news, /movers) |
| `api` | `api/` | FastAPI backend, entrypoint `main:app` |

Routing:
- `/api/*` → FastAPI service
- everything else → Next.js service

The browser only calls same-origin `/api/*`, so there is **no CORS setup and no `API_ORIGIN`
env var**. `web/next.config.ts` no longer has an external rewrite.

## Notes / caveats

- Hobby is free and needs **no card**. Vercel Functions on Hobby allow up to 300s duration —
  plenty for these endpoints. Python bundle limit is 500 MB (our deps are well under it).
- SQLite writes go to `/tmp/egx.db` on Vercel (`api/storage/db.py` detects `VERCEL=1`),
  because serverless filesystems are read-only. **Data is ephemeral** and resets on redeploy.
- Next.js is pinned to **16.5.2** (16.4.2 had security advisories that broke builds).
- Live prices come from scraped endpoints: Mubasher commonly returns 401 outside Egypt,
  but the code falls back to the TradingView scanner (verified working).
- `app.py` (Streamlit) is not used by this deployment.
- `render.yaml` remains in the repo only as an optional alternative if you later get a card.

## Local verification

```bash
# website
cd web && npm ci && npm run build

# api (self-contained copy of the Python packages lives in api/)
cd api && pip install -r requirements.txt && uvicorn main:app --reload
```
