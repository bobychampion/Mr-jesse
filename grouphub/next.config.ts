import type { NextConfig } from "next";

// Cache Components is deliberately off: every Hub page depends on the signed-in
// user, so plain dynamic server rendering is simpler and easier to maintain.
const nextConfig: NextConfig = {
  // PGlite (local dev database) ships WASM files that must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: {
    // Only mail attachments are sent through the Hub (files live in Google
    // Drive); they are capped at 4.5 MB in src/lib/http.ts, under the host's 6 MB limit.
    serverActions: { bodySizeLimit: "5mb" },
    proxyClientMaxBodySize: "5mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
