import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const isDev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  // Next.js adds inline scripts to every page; eval is needed only by the dev server.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  // Chapa's payment page: without JavaScript the booking form leads straight to it.
  "form-action 'self' https://checkout.chapa.co",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // For the Docker image: only the files the website needs. `next start` does not work with it.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  // CLAUDE.md is the only instructions file; without this the dev server writes an AGENTS.md as well.
  agentRules: false,
  // Uploaded photos are made smaller in the browser first, to about half a megabyte.
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "4mb" } },
  images: { formats: ["image/avif", "image/webp"] },
  // Another lockfile higher up on the disk must not change what is built.
  turbopack: { root: import.meta.dirname },
  // Private links and tokens must not reach the logs.
  logging: { serverFunctions: false, incomingRequests: { ignore: [/reset-password/, /verify-email/, /\/manage\//] } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      {
        source: "/:locale/:page(reset-password|verify-email)",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      {
        source: "/:locale/:page(manage|book/confirmation)/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
