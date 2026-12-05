import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is per-user and polls live data, so static/partial caching is disabled.
  cacheComponents: false,
  // The class is reached through `tailscale serve`, which proxies to localhost:3000.
  allowedDevOrigins: ["**.ts.net"],
  experimental: {
    serverActions: {
      // Help replies can carry an image (max 5 MB) through a server action.
      bodySizeLimit: "6mb",
      allowedOrigins: ["**.ts.net"],
    },
  },
};

export default nextConfig;
