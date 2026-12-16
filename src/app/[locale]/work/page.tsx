import { notFound, redirect } from 'next/navigation'
import { isLocale } from '@/lib/i18n'

// The Work page was folded into the homepage's Projects section.
export default async function LegacyWorkRoute({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  redirect(`/${locale}#projects`)
}
