import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Markdown } from '@/components/Markdown'
import { getProfile } from '@/lib/db'
import { copy, isLocale, localize } from '@/lib/i18n'

export const metadata: Metadata = { title: 'About / 关于' }
export default async function About({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  let profile = null
  try {
    profile = await getProfile()
  } catch {
    /* Initial setup */
  }
  const bio = localize(profile?.bio, locale)
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">01 / ABOUT</span>
        <h1 className="page-title">{localize(profile?.name, locale).text || t.about}</h1>
        <p>{localize(profile?.headline, locale).text || t.noProfileText}</p>
      </div>
      <div className="about-grid">
        <h2>{t.bio}</h2>
        {bio.text ? (
          <div>
            <Markdown>{bio.text}</Markdown>
            {bio.isFallback && <span className="fallback-note">{t.languageFallback}</span>}
          </div>
        ) : (
          <p>{t.noProfileText}</p>
        )}
      </div>
      {profile && (
        <>
          <div className="about-grid">
            <h2>{t.experience}</h2>
            <Markdown>{localize(profile.experience, locale).text}</Markdown>
          </div>
          <div className="about-grid">
            <h2>{t.interests}</h2>
            <Markdown>{localize(profile.interests, locale).text}</Markdown>
          </div>
        </>
      )}
    </>
  )
}
