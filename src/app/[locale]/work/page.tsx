import { notFound } from 'next/navigation'
import Link from 'next/link'
import { PenLine } from 'lucide-react'
import { ProjectCard } from '@/components/ContentCard'
import { WorkDocumentCard } from '@/components/WorkDocumentCard'
import { listEntries, listProjects } from '@/lib/db'
import { copy, isLocale } from '@/lib/i18n'

export default async function Work({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  let projects: Awaited<ReturnType<typeof listProjects>> = []
  let documents: Awaited<ReturnType<typeof listEntries>> = []
  if (process.env.MONGODB_URI)
    try {
      ;[projects, documents] = await Promise.all([listProjects(), listEntries({ kind: 'work' })])
    } catch {
      /* Database unavailable */
    }
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">02 / WORK</span>
        <h1 className="page-title">{t.work}</h1>
        <p>{t.workNotes}</p>
      </div>
      <div className="work-sections">
        <section className="work-section">
          <div className="section-heading">
            <div>
              <span className="section-index">01 / PROJECTS</span>
              <h2>{t.selectedWork}</h2>
            </div>
          </div>
          <div className="project-grid">
            {projects.map(project => (
              <ProjectCard
                key={project.id}
                project={project}
                locale={locale}
              />
            ))}
            {!projects.length && <div className="empty-state">{t.noProjects}</div>}
          </div>
        </section>
        <section
          className="work-section work-documents-section"
          id="work-documents"
        >
          <div className="section-heading work-documents-heading">
            <div>
              <span className="section-index">02 / DOCUMENTS</span>
              <h2>{t.workNotes}</h2>
            </div>
            <Link
              id="work-write-trigger"
              className="button-primary"
              href={`/${locale}/write?kind=work`}
            >
              <PenLine
                size={16}
                aria-hidden="true"
              />
              {t.writeDocument}
            </Link>
          </div>
          <div className="work-document-list">
            {documents.map(document => (
              <WorkDocumentCard
                key={document.id}
                entry={document}
                locale={locale}
              />
            ))}
            {!documents.length && <div className="empty-state">{t.noWorkNotes}</div>}
          </div>
        </section>
      </div>
    </>
  )
}
