import { notFound } from 'next/navigation'
import { ContactPanel } from '@/components/ContactPanel'
import { getProfile } from '@/lib/db'
import { copy, isLocale, localize } from '@/lib/i18n'
import type { ProfileInput } from '@/lib/schema'

export default async function Contact({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  let profile: ProfileInput | null = null
  try {
    profile = await getProfile()
  } catch {
    /* Initial setup */
  }
  return (
    <>
      <div className="page-heading">
        <h1 className="page-title">{t.sayHello}</h1>
      </div>
      <div className="contact-page">
        <ContactPanel
          locale={locale}
          headline={localize(profile?.headline, locale).text}
          intro={localize(profile?.contactIntro, locale).text}
          contacts={profile?.contacts ?? []}
          noteHref={`/${locale}#guestbook`}
        />
      </div>
    </>
  )
}
