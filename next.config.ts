import type { NextConfig } from "next";

const config: NextConfig = {
  // The dev badge flashes "Rendering" on every navigation and sits over the header buttons. Errors still show.
  devIndicators: false,
  experimental: {
    // Reuse a page you visited in the last 30 s instead of re-rendering it on the server. Saves call
    // router.refresh(), which clears this cache, so edits never show stale data.
    staleTimes: { dynamic: 30 },
  },
};

export default config;
