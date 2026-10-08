import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SiteHeader } from '@/components/SiteHeader'
import { SiteFooter } from '@/components/SiteFooter'
import { getProfile } from '@/lib/db'
import { isLocale, localize } from '@/lib/i18n'
import '../globals.css'
import '../visual-refresh.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: { default: 'Personal Archive', template: '%s · Personal Archive' },
  description: 'A personal archive of work, tools, learning and life.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  openGraph: { type: 'website', title: 'Personal Archive', description: 'Work, tools, learning and life.' }
}

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  let name = ''
  if (process.env.MONGODB_URI)
    try {
      name = localize((await getProfile())?.name, locale).text
    } catch {
      /* Site remains available during an outage. */
    }
  return (
    <html lang={locale}>
      <body>
        <SiteHeader
          locale={locale}
          name={name}
        />
        <main
          id="main"
          className="page-shell"
        >
          {children}
        </main>
        <SiteFooter locale={locale} />
      </body>
    </html>
  )
}
