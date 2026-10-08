import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  serverExternalPackages: ['mongodb', 'cloudinary'],
  outputFileTracingRoot: process.cwd(),
  turbopack: { root: process.cwd() }
}

export default nextConfig
