import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import { Markdown } from '@/components/Markdown'
import { getProject } from '@/lib/db'
import { copy, isLocale, localize } from '@/lib/i18n'

type Props = { params: Promise<{ locale: string; slug: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  try {
    const project = await getProject(slug)
    if (project)
      return {
        title: localize(project.title, locale).text,
        description: localize(project.summary, locale).text,
        alternates: { canonical: `/${locale}/projects/${slug}` }
      }
  } catch {
    /* Initial setup */
  }
  return { title: 'Projects' }
}
export default async function ProjectDetail({ params }: Props) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  let project
  try {
    project = await getProject(slug)
  } catch {
    notFound()
  }
  if (!project) notFound()
  const t = copy[locale]
  const title = localize(project.title, locale)
  return (
    <div className="detail-layout">
      <article>
        <Link
          className="text-link"
          href={`/${locale}#projects`}
        >
          <ArrowLeft
            size={15}
            aria-hidden="true"
          />
          {t.projectsTitle}
        </Link>
        <h1 className="detail-title">{title.text}</h1>
        {project.date && <p className="detail-meta">{project.date}</p>}
        {title.isFallback && <span className="fallback-note">{t.languageFallback}</span>}
        <p className="detail-summary">{localize(project.summary, locale).text}</p>
        {project.cover && (
          <img
            className="detail-cover"
            src={project.cover}
            alt=""
          />
        )}
        <Markdown>{localize(project.body, locale).text}</Markdown>
      </article>
      <aside className="detail-aside">
        <dl>
          <dt>{t.role}</dt>
          <dd>{localize(project.role, locale).text}</dd>
          <dt>{t.outcome}</dt>
          <dd>{localize(project.outcome, locale).text}</dd>
          {project.tags.length > 0 && (
            <>
              <dt>{t.tagsLabel}</dt>
              <dd>{project.tags.join('，')}</dd>
            </>
          )}
          {project.links.length > 0 && (
            <>
              <dt>{t.open}</dt>
              {project.links.map(link => (
                <dd key={link}>
                  <a
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link}
                  </a>
                </dd>
              ))}
            </>
          )}
        </dl>
      </aside>
    </div>
  )
}
