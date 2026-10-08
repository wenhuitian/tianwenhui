import type { MetadataRoute } from 'next'
import { listEntries, listProjects } from '@/lib/db'
export const dynamic = 'force-dynamic'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  const pages = ['', '/about', '/work', '/journal', '/contact']
  let entries: Awaited<ReturnType<typeof listEntries>> = [],
    projects: Awaited<ReturnType<typeof listProjects>> = []
  if (process.env.MONGODB_URI)
    try {
      ;[entries, projects] = await Promise.all([listEntries(), listProjects()])
    } catch {
      /* Database unavailable */
    }
  return (['zh', 'en'] as const).flatMap(locale => [
    ...pages.map(page => ({ url: `${base}/${locale}${page}`, changeFrequency: 'weekly' as const })),
    ...entries.map(entry => ({ url: `${base}/${locale}/journal/${entry.slug}`, lastModified: entry.updatedAt })),
    ...projects.map(project => ({ url: `${base}/${locale}/work/${project.slug}`, lastModified: project.updatedAt }))
  ])
}
