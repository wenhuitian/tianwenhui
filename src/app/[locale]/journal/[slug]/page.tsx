import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EntryCard } from '@/components/ContentCard'
import { Markdown } from '@/components/Markdown'
import { getEntry, listEntries } from '@/lib/db'
import { copy, isLocale, localize } from '@/lib/i18n'
import { sectionPath } from '@/lib/sections'

type Props = { params: Promise<{ locale: string; slug: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  try {
    const entry = await getEntry(slug)
    if (entry)
      return {
        title: localize(entry.title, locale).text,
        description: localize(entry.summary, locale).text,
        alternates: { canonical: `/${locale}/journal/${slug}` }
      }
  } catch {
    /* Initial setup */
  }
  return { title: 'Journal' }
}
export default async function EntryDetail({ params }: Props) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  let entry
  try {
    entry = await getEntry(slug)
  } catch {
    notFound()
  }
  if (!entry) notFound()
  const t = copy[locale]
  const title = localize(entry.title, locale)
  const body = localize(entry.body, locale)
  let related: Awaited<ReturnType<typeof listEntries>> = []
  try {
    related = (await listEntries({ kind: entry.kind, limit: 4 })).filter(item => item.id !== entry.id).slice(0, 2)
  } catch {
    /* Related items optional */
  }
  return (
    <>
      <div className="detail-layout">
        <article>
          <Link
            className="text-link"
            href={`/${locale}/${sectionPath(entry.kind)}`}
          >
            ← {t.back}
          </Link>
          <div
            className="eyebrow"
            style={{ marginTop: 50 }}
          >
            03 / {t[entry.kind]}
          </div>
          <h1 className="detail-title">{title.text}</h1>
          {(title.isFallback || body.isFallback) && <span className="fallback-note">{t.languageFallback}</span>}
          <p className="detail-summary">{localize(entry.summary, locale).text}</p>
          {entry.cover && (
            <img
              className="detail-cover"
              src={entry.cover}
              alt=""
            />
          )}
          <Markdown>{body.text}</Markdown>
        </article>
        <aside className="detail-aside">
          <dl>
            <dt>{t.updated}</dt>
            <dd>{new Date(entry.updatedAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US')}</dd>
            <dt>{t.tags}</dt>
            <dd>{entry.tags.join(' · ')}</dd>
          </dl>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="section">
          <div className="section-heading">
            <h2>{t.related}</h2>
          </div>
          <div className="entry-grid">
            {related.map(item => (
              <EntryCard
                key={item.id}
                entry={item}
                locale={locale}
              />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
