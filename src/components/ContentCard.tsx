import Link from 'next/link'
import { copy, localize, type Locale } from '@/lib/i18n'
import type { Entry } from '@/lib/schema'

function dateLabel(value: string, locale: Locale) {
  return new Date(value).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'long',
    timeZone: 'Asia/Shanghai'
  })
}

export function EntryCard({ entry, locale }: { entry: Entry; locale: Locale }) {
  const t = copy[locale]
  const summary = localize(entry.summary, locale).text
  return (
    <Link
      className="content-card"
      href={`/${locale}/journal/${entry.slug}`}
    >
      {entry.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="content-card-cover"
          src={entry.cover}
          alt=""
          loading="lazy"
        />
      )}
      <span className="card-meta">
        <span className={`category-dot ${entry.kind}`} />
        {t[entry.kind]}，{dateLabel(entry.updatedAt, locale)}
      </span>
      <span className="content-card-title">{localize(entry.title, locale).text}</span>
      {summary && <span className="content-card-summary">{summary}</span>}
      {entry.tags.length > 0 && (
        <span className="tags">
          {entry.tags.slice(0, 3).map(tag => (
            <span key={tag}>#{tag}</span>
          ))}
        </span>
      )}
    </Link>
  )
}
