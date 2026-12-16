import type { NextConfig } from "next";

// /api/* is routed to the FastAPI Vercel Service by the root vercel.json,
// so no framework-level rewrite (or API_ORIGIN env var) is needed here.
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
