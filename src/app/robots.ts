import type { MetadataRoute } from 'next'
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/zh/', '/en/'],
        disallow: ['/api/', '/zh/admin', '/en/admin', '/zh/me', '/en/me', '/zh/login', '/en/login']
      }
    ],
    sitemap: `${base}/sitemap.xml`
  }
}
