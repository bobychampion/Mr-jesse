import type { NextConfig } from "next";

// Cache Components is deliberately off: every Hub page depends on the signed-in
// user, so plain dynamic server rendering is simpler and easier to maintain.
const nextConfig: NextConfig = {
  // PGlite (local dev database) ships WASM files that must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: {
    // Document uploads go through Server Actions; files are capped at 20 MB in
    // src/lib/storage.ts, plus a little room for the other form fields.
    serverActions: { bodySizeLimit: "21mb" },
    proxyClientMaxBodySize: "21mb",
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
