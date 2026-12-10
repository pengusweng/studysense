import type { NextConfig } from "next";

/** Where the StudySense API runs (api/README.md). Read on the server only; the browser never calls it directly. */
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Keep the presentation build apart from a normal replay build in the same checkout.
  distDir: process.env.NEXT_PUBLIC_STUDYSENSE_SYNTHETIC_DEMO === "1" ? ".next-synthetic" : ".next",
  // The browser calls /api/... on the page's own origin and Next forwards it, so CORS, IPv6 "localhost" and
  // opening the app by IP address can't stop the estimate from loading.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
};

export default nextConfig;
