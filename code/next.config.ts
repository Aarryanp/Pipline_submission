import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Keep screens you've opened in the browser for 2 minutes, so going back
    // to them is instant instead of asking the server again.
    staleTimes: { dynamic: 120, static: 300 },
    // Turbopack's saved build work kept an old copy of globals.css on Vercel
    // (5 Dec: new animations were missing from the live CSS), so every
    // build and dev start reads the CSS fresh. Builds take a little longer.
    turbopackFileSystemCacheForBuild: false,
    turbopackFileSystemCacheForDev: false,
  },
  // The installed app's helper (public/sw.js) must always be fetched fresh,
  // so an update reaches phones on their next visit.
  // The menu calls it Clients, so /clients opens it too.
  async redirects() {
    return [{ source: "/clients", destination: "/pipeline", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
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
