import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PenLine } from 'lucide-react'
import { EntryCard } from '@/components/ContentCard'
import { listEntries } from '@/lib/db'
import { copy, isLocale } from '@/lib/i18n'
import { isWritableKind } from '@/lib/sections'

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ kind?: string; tag?: string; q?: string }> }
export default async function Journal({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  const { kind, tag, q } = await searchParams
  let entries: Awaited<ReturnType<typeof listEntries>> = []
  let all: Awaited<ReturnType<typeof listEntries>> = []
  if (process.env.MONGODB_URI)
    try {
      ;[entries, all] = await Promise.all([listEntries({ kind, tag, query: q }), listEntries()])
    } catch {
      /* Database unavailable */
    }
  const tags = Array.from(new Set(all.flatMap(item => item.tags))).slice(0, 25)
  const kinds = ['all', 'skill', 'tool', 'exploration', 'life'] as const
  function href(nextKind?: string, nextTag?: string) {
    const query = new URLSearchParams()
    if (nextKind && nextKind !== 'all') query.set('kind', nextKind)
    if (nextTag) query.set('tag', nextTag)
    if (q) query.set('q', q)
    return `/${locale}/journal${query.size ? `?${query}` : ''}`
  }
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">03 / JOURNAL</span>
        <h1 className="page-title">{t.journal}</h1>
        <p>{t.introNote}</p>
        {isWritableKind(kind) && (
          <Link
            id="journal-write-trigger"
            className="button-primary journal-write-link"
            href={`/${locale}/write?kind=${kind}`}
          >
            <PenLine
              size={16}
              aria-hidden="true"
            />
            {t.writeDocument}
          </Link>
        )}
      </div>
      <div className="filter-bar">
        <div className="filter-tabs">
          {kinds.map(item => (
            <Link
              key={item}
              className={(kind || 'all') === item ? 'active' : ''}
              href={href(item, tag)}
            >
              {t[item]}
            </Link>
          ))}
        </div>
        <form
          className="search-form"
          action={`/${locale}/journal`}
        >
          <input
            type="hidden"
            name="kind"
            value={kind || ''}
          />
          <input
            type="search"
            name="q"
            defaultValue={q || ''}
            placeholder={t.search}
            aria-label={t.search}
          />
          <button type="submit">{t.searchButton}</button>
        </form>
      </div>
      {tags.length > 0 && (
        <div className="filter-tags">
          {tags.map(item => (
            <Link
              className={tag === item ? 'active' : ''}
              key={item}
              href={href(kind, tag === item ? undefined : item)}
            >
              #{item}
            </Link>
          ))}
          {(kind || tag || q) && <Link href={`/${locale}/journal`}>{t.clear}</Link>}
        </div>
      )}
      <div className="entry-grid">
        {entries.map(entry => (
          <EntryCard
            key={entry.id}
            entry={entry}
            locale={locale}
          />
        ))}
        {!entries.length && (
          <div className="empty-state">
            <h3>{t.empty}</h3>
            {(kind || tag || q) && (
              <Link
                className="text-link"
                href={`/${locale}/journal`}
              >
                {t.clear}
              </Link>
            )}
          </div>
        )}
      </div>
    </>
  )
}
