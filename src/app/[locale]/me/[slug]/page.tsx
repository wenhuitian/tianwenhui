import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { Markdown } from '@/components/Markdown'
import { isAuthenticated } from '@/lib/auth'
import { getEntry } from '@/lib/db'
import { copy, isLocale, localize } from '@/lib/i18n'

export const metadata = { robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
export default async function PrivateDetail({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  if (!(await isAuthenticated())) redirect(`/${locale}/login?next=/${locale}/me/${encodeURIComponent(slug)}`)
  let entry
  try {
    entry = await getEntry(slug, true)
  } catch {
    notFound()
  }
  if (!entry || entry.status !== 'private') notFound()
  const t = copy[locale]
  return (
    <div className="detail-layout">
      <article>
        <Link
          className="text-link"
          href={`/${locale}/me`}
        >
          ← {t.back}
        </Link>
        <div
          className="eyebrow"
          style={{ marginTop: 45 }}
        >
          {t.privateBadge}
        </div>
        <h1 className="detail-title">{localize(entry.title, locale).text}</h1>
        <Markdown>{localize(entry.body, locale).text}</Markdown>
      </article>
    </div>
  )
}
