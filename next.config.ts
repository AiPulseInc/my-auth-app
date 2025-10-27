import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: 'standalone',
  eslint: {
    // Ignore ESLint errors during builds (for production deployment)
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Ignore TypeScript errors in workers directory during build
    ignoreBuildErrors: false,
  },
  webpack: (config) => {
    // Exclude workers directory from webpack compilation
    config.watchOptions = {
      ...config.watchOptions,
      ignored: ['**/workers/**', '**/node_modules/**'],
    };
    return config;
  },
  // Exclude workers directory from being processed
  pageExtensions: ['tsx', 'ts', 'jsx', 'js'].map(ext => `page.${ext}`).concat(['tsx', 'ts', 'jsx', 'js']),
};

export default nextConfig;
