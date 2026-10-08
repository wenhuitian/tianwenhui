import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { copy, localize, type Locale } from '@/lib/i18n'
import type { Entry, Project } from '@/lib/schema'

export function EntryCard({ entry, locale, isPrivate = false }: { entry: Entry; locale: Locale; isPrivate?: boolean }) {
  const t = copy[locale]
  return (
    <Link
      className="content-card"
      href={`/${locale}/${isPrivate ? 'me' : 'journal'}/${entry.slug}`}
    >
      <div className="card-meta">
        <span className={`category-dot ${entry.kind}`} />
        {t[entry.kind]}
        <span className="meta-divider">/</span>
        {new Date(entry.updatedAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US', {
          year: 'numeric',
          month: 'short'
        })}
      </div>
      <div className="card-main">
        <h3>{localize(entry.title, locale).text}</h3>
        <ArrowUpRight
          size={20}
          aria-hidden="true"
        />
      </div>
      <p>{localize(entry.summary, locale).text}</p>
      <div className="tags">
        {entry.tags.slice(0, 3).map(tag => (
          <span key={tag}>#{tag}</span>
        ))}
      </div>
    </Link>
  )
}
export function ProjectCard({ project, locale }: { project: Project; locale: Locale }) {
  return (
    <Link
      className="project-card"
      href={`/${locale}/work/${project.slug}`}
    >
      <div className="project-image">
        {project.cover ? (
          <img
            src={project.cover}
            alt=""
            loading="lazy"
          />
        ) : (
          <span aria-hidden="true">✳</span>
        )}
      </div>
      <div className="project-info">
        <div>
          <span className="eyebrow">{project.date || 'PROJECT'}</span>
          <h3>{localize(project.title, locale).text}</h3>
          <p>{localize(project.summary, locale).text}</p>
        </div>
        <ArrowUpRight
          size={22}
          aria-hidden="true"
        />
      </div>
      <div className="tags">
        {project.tags.slice(0, 4).map(tag => (
          <span key={tag}>#{tag}</span>
        ))}
      </div>
    </Link>
  )
}
