
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // 외부 차량 이미지 허용
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "pub-b1b0dda9cb0644008ffedffa8be50cbf.r2.dev",
      },
    ],
  },
};

export default nextConfig;
