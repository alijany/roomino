import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    domains: ['*'],
  },
  output: 'standalone',
  async rewrites() {
    return [
      { source: '/yalda-405', destination: '/yalda-405/index.html' },
      { source: '/yalda-405/', destination: '/yalda-405/index.html' },
    ];
  },
};

export default nextConfig;
