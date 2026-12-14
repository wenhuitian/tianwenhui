import Link from 'next/link'
import { localize, type Locale } from '@/lib/i18n'
import type { Entry } from '@/lib/schema'

export function WorkDocumentCard({ entry, locale }: { entry: Entry; locale: Locale }) {
  const summary = localize(entry.summary, locale).text
  return (
    <Link
      className="work-document-card"
      href={`/${locale}/journal/${entry.slug}`}
    >
      <span className="work-document-date">
        {new Date(entry.updatedAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          timeZone: 'Asia/Shanghai'
        })}
      </span>
      <span className="work-document-title">{localize(entry.title, locale).text}</span>
      {summary && <span className="work-document-summary">{summary}</span>}
    </Link>
  )
}
