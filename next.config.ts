import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Semua halaman butuh login, jadi dirender per-request (model caching klasik).
  experimental: {
    serverActions: {
      // Upload logo nota (maks 1 MB) + overhead multipart form
      bodySizeLimit: "2mb",
    },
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
