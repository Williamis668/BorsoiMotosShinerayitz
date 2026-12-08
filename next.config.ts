import type { NextConfig } from "next";
import { readFileSync } from "node:fs";

// Hashes dos scripts do site, gerados por scripts/preparar-site.mjs
let hashes: string[] = [];
try { hashes = JSON.parse(readFileSync("./lib/csp-hashes.json", "utf8")); } catch { /* rode npm run preparar */ }

const supa = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");

const cspSite = [
  "default-src 'self'",
  `script-src 'self' ${hashes.join(" ")} https://www.googletagmanager.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  `img-src 'self' data: ${supa} https://www.googletagmanager.com https://*.google-analytics.com`,
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const comuns = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const config: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  reactStrictMode: true,
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/site.html" }], afterFiles: [], fallback: [] };
  },
  async redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: "www.borsoishineray.com.br" }], destination: "https://borsoishineray.com.br/:path*", permanent: true },
      { source: "/index.html", destination: "/", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: comuns },
      { source: "/", headers: [{ key: "Content-Security-Policy", value: cspSite }, { key: "Cache-Control", value: "public, max-age=0, must-revalidate" }] },
      { source: "/site.html", headers: [{ key: "Content-Security-Policy", value: cspSite }, { key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/img/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};

export default config;
