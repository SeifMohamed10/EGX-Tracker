# EGX Tracker — Vercel + Render (free) deployment

The Next.js site in `web/` is deployed to **Vercel Hobby** (free).
The Python FastAPI backend in `api/` is deployed to a **Render free web service**.

## 1. Deploy the API on Render

- Render Dashboard → **New → Blueprint** → connect `SeifMohamed10/EGX-Tracker` → use `render.yaml`.
- Or manually: **New → Web Service** → repo → Root Directory `.` → Runtime `Python` → Plan `Free` → Region `Frankfurt`.
  - Build: `pip install -r api/requirements.txt`
  - Start: `uvicorn api.main:app --host 0.0.0.0 --port $PORT`
- After it deploys, copy the URL (e.g. `https://egx-tracker-api.onrender.com`).
- Set environment variable `CORS_ORIGINS` to your Vercel URL (no trailing slash, comma-separated if several).

## 2. Deploy the site on Vercel

- Vercel → **Add New → Project** → import `SeifMohamed10/EGX-Tracker`.
- **Root Directory: `web`** (not the repository root).
- Framework: Next.js (auto-detected). Build `npm run build`, install `npm ci`.
- Environment variable: `API_ORIGIN` = your Render URL from step 1 (no trailing slash).
  `web/next.config.ts` rewrites `/api/*` to that origin at build time.
- Deploy. Every push to `main` redeploys both services.

## 3. Notes / caveats

- Next.js was upgraded to **16.5.2** — 16.4.2 had security advisories that stop `next build`.
- The browser only calls same-origin `/api/*`; Vercel proxies those to the Render API.
- Render free services **sleep after 15 minutes idle**; the first request after sleep may take ~1 minute.
- SQLite data (positions, alerts, price history) is **ephemeral** on both hosts — it resets on redeploy.
- `app.py` (Streamlit) is not part of this deployment.
- Live prices come from scraped public endpoints: Mubasher may be geo-blocked from Render's
  region, but `app.py`/`api` fall back to the TradingView scanner (verified working).

## Local verification

```bash
cd web
npm ci
API_ORIGIN=https://your-api.onrender.com npm run build
```
