import Link from 'next/link'
import { redirect, notFound } from 'next/navigation'
import { EntryCard } from '@/components/ContentCard'
import { isAuthenticated } from '@/lib/auth'
import { listEntries } from '@/lib/db'
import { copy, isLocale } from '@/lib/i18n'

export const metadata = { robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
export default async function Me({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ q?: string }>
}) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  if (!(await isAuthenticated())) redirect(`/${locale}/login?next=/${locale}/me`)
  const t = copy[locale]
  const { q } = await searchParams
  let entries: Awaited<ReturnType<typeof listEntries>> = []
  try {
    entries = await listEntries({ privateOnly: true, query: q })
  } catch {
    /* Initial setup */
  }
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">PRIVATE / ARCHIVE</span>
        <h1 className="page-title">{t.private}</h1>
        <p>{t.privateBadge}</p>
      </div>
      <div className="filter-bar">
        <Link
          className="text-link"
          href={`/${locale}/admin`}
        >
          {t.admin} →
        </Link>
        <form
          className="search-form"
          action={`/${locale}/me`}
        >
          <input
            type="search"
            name="q"
            defaultValue={q || ''}
            placeholder={t.search}
            aria-label={t.search}
          />
          <button>{t.searchButton}</button>
        </form>
      </div>
      <div className="entry-grid">
        {entries.map(entry => (
          <EntryCard
            key={entry.id}
            entry={entry}
            locale={locale}
            isPrivate
          />
        ))}
        {!entries.length && <div className="empty-state">{t.emptyPrivate}</div>}
      </div>
    </>
  )
}
