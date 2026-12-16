import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import { SiteHeader } from '@/components/SiteHeader'
import { InlineScript } from '@/components/InlineScript'
import { PixelBuddy } from '@/components/PixelBuddy'
import { SiteFooter } from '@/components/SiteFooter'
import { getProfile } from '@/lib/db'
import { isLocale, localize } from '@/lib/i18n'
import { INTRO_SEEN_KEY, THEME_KEY } from '@/lib/client-keys'
import { homeSectionFlags } from '@/lib/public'
import '../fonts.css'
import '../globals.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: { default: 'wenhui', template: '%s · wenhui' },
  description: 'A personal archive of work, tools, learning and life.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  openGraph: { type: 'website', title: 'wenhui', description: 'Work, tools, learning and life.' }
}
export const viewport: Viewport = { themeColor: '#000000' }

// Runs before the first paint: uses the saved theme (dark when nothing is saved), and hides the photo wall intro when it
// already played in this tab or the visitor prefers reduced motion. Keys match src/lib/client-keys.ts.
const BOOT_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});d.dataset.theme=t==="light"?"light":"dark"}catch(e){d.dataset.theme="dark"}try{d.dataset.intro=sessionStorage.getItem(${JSON.stringify(INTRO_SEEN_KEY)})||matchMedia("(prefers-reduced-motion: reduce)").matches?"skip":"play"}catch(e){d.dataset.intro="skip"}})()`

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const [profile, sections] = await Promise.all([
    process.env.MONGODB_URI ? getProfile().catch(() => null) : null,
    homeSectionFlags()
  ])
  // The site stays available during a database outage, just without the owner's name.
  const name = localize(profile?.name, locale).text
  return (
    <html
      lang={locale === 'zh' ? 'zh-CN' : 'en'}
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        <InlineScript html={BOOT_SCRIPT} />
        {/* The Latin faces show up on every page; Chinese slices load on demand through unicode-range. */}
        {['inter-latin-wght-normal', 'space-grotesk-latin-wght-normal'].map(file => (
          <link
            key={file}
            rel="preload"
            href={`/fonts/${file}.woff2`}
            as="font"
            type="font/woff2"
            crossOrigin=""
          />
        ))}
      </head>
      <body>
        <SiteHeader
          locale={locale}
          name={name}
          sections={sections}
        />
        <main
          id="main"
          className="page-shell"
        >
          {children}
        </main>
        <SiteFooter
          locale={locale}
          name={name}
        />
        <PixelBuddy locale={locale} />
      </body>
    </html>
  )
}
