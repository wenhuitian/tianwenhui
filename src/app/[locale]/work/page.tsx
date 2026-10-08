import { notFound } from 'next/navigation'
import { ProjectCard } from '@/components/ContentCard'
import { listProjects } from '@/lib/db'
import { copy, isLocale } from '@/lib/i18n'

export default async function Work({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  let projects: Awaited<ReturnType<typeof listProjects>> = []
  if (process.env.MONGODB_URI)
    try {
      projects = await listProjects()
    } catch {
      /* Database unavailable */
    }
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">02 / WORK</span>
        <h1 className="page-title">{t.work}</h1>
      </div>
      <div
        className="project-grid"
        style={{ paddingTop: 35 }}
      >
        {projects.map(project => (
          <ProjectCard
            key={project.id}
            project={project}
            locale={locale}
          />
        ))}
        {!projects.length && <div className="empty-state">{t.noProjects}</div>}
      </div>
    </>
  )
}
