import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/repopulse-2027-1",
  assetPrefix: "/repopulse-2027-1/",
  images: {
    unoptimized: true,
  },
};

export default nextConfig;