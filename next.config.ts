import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Produces .next/standalone/server.js for running on our own server with PM2 (see deploy/).
  output: 'standalone',
  // Hides the round "N" button Next.js shows in development. Build errors still appear.
  devIndicators: false,
  serverExternalPackages: ['mongodb', 'cloudinary'],
  outputFileTracingRoot: process.cwd(),
  turbopack: { root: process.cwd() }
}

export default nextConfig
