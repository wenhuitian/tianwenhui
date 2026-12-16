import { notFound, redirect } from 'next/navigation'
import { isLocale } from '@/lib/i18n'

// Project pages moved from /work/<slug> to /projects/<slug>.
export default async function LegacyProjectRoute({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  redirect(`/${locale}/projects/${encodeURIComponent(slug)}`)
}
