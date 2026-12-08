import Link from 'next/link'
import { ArrowUpRight, Cog } from 'lucide-react'
import { localize, type Locale } from '@/lib/i18n'
import type { Entry } from '@/lib/schema'

export function WorkDocumentCard({ entry, locale }: { entry: Entry; locale: Locale }) {
  return (
    <Link
      className="work-document-card"
      href={`/${locale}/journal/${entry.slug}`}
    >
      <div
        className="document-folder"
        aria-hidden="true"
      >
        <span className="document-folder-tab" />
        <span className="document-sheet">
          <i />
          <i />
          <i />
        </span>
        <Cog
          className="document-gear"
          size={28}
        />
      </div>
      <div className="work-document-copy">
        <div className="work-document-meta">
          <span>
            DOC /{' '}
            {new Date(entry.updatedAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US', {
              year: 'numeric',
              month: 'short',
              day: '2-digit'
            })}
          </span>
          <ArrowUpRight size={16} />
        </div>
        <h3>{localize(entry.title, locale).text}</h3>
        <p>{localize(entry.summary, locale).text}</p>
        <div className="tags">
          {entry.tags.slice(0, 3).map(tag => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>
      </div>
    </Link>
  )
}
