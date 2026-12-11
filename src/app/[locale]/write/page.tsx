import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { ObjectId } from 'mongodb'
import { getHeroSlides } from '@/lib/db'
import { copy, isLocale } from '@/lib/i18n'
import { isMediaConfigured } from '@/lib/media'
import type { HeroSlide } from '@/lib/schema'
import { isWritableKind, SECTION_LABELS, sectionPath, writerPath, type WriterTarget } from '@/lib/sections'
import { isWorkWriter, isWriterConfigured } from '@/lib/work-writer-auth'
import { publish, signIn, signOut } from './actions'
import { DocumentWriter } from './DocumentWriter'
import { HeroSlideManager } from './HeroSlideManager'
import { WriterSignIn } from './WriterSignIn'

export const metadata: Metadata = { robots: { index: false, follow: false } }

// Slides saved by older versions may lack newer fields; fill them so every input in the manager stays controlled.
function withSlideDefaults(slide: Partial<HeroSlide>): HeroSlide {
  return {
    id: '',
    mobileImageUrl: '',
    location: '',
    date: '',
    focusX: 50,
    focusY: 50,
    overlay: 0.58,
    enabled: true,
    ...slide,
    imageUrl: slide.imageUrl ?? '',
    title: slide.title ?? {}
  }
}

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ kind?: string | string[]; view?: string | string[] }>
}
export default async function WriteDocument({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  const { kind: requestedKind, view } = await searchParams
  const kind = isWritableKind(requestedKind) ? requestedKind : 'work'
  const target: WriterTarget = view === 'hero' ? 'hero' : kind
  const configured = isWriterConfigured()
  const isSignedIn = configured && (await isWorkWriter())

  let heroSlides: HeroSlide[] | null = null
  if (isSignedIn && target === 'hero')
    heroSlides = await getHeroSlides()
      .then(slides => slides.map(withSlideDefaults))
      .catch(() => null)

  return (
    <section className={target === 'hero' ? 'work-writer work-writer-wide' : 'work-writer'}>
      <Link
        className="text-link"
        href={target === 'hero' ? `/${locale}` : `/${locale}/${sectionPath(kind)}`}
      >
        <ArrowLeft
          size={15}
          aria-hidden="true"
        />
        {target === 'hero' ? t.home : t[SECTION_LABELS[kind]]}
      </Link>
      <div className="work-writer-heading">
        <h1 className="page-title">{target === 'hero' ? t.heroManager : t.writeDocument}</h1>
        {isSignedIn && (
          <form action={signOut.bind(null, locale, target)}>
            <button
              className="secondary-button"
              type="submit"
            >
              {t.writerSignOut}
            </button>
          </form>
        )}
      </div>
      {isSignedIn && (
        <nav
          className="section-picker-options writer-tabs"
          aria-label={t.writerTools}
        >
          <Link
            id="writer-document-tab"
            href={writerPath(locale, kind)}
            aria-current={target === 'hero' ? undefined : 'page'}
          >
            {t.writeDocument}
          </Link>
          <Link
            id="writer-hero-tab"
            href={writerPath(locale, 'hero')}
            aria-current={target === 'hero' ? 'page' : undefined}
          >
            {t.heroManager}
          </Link>
        </nav>
      )}
      {!configured && <p className="notice">{t.writerUnavailable}</p>}
      {configured && !isSignedIn && (
        <WriterSignIn
          locale={locale}
          action={signIn.bind(null, locale, target)}
        />
      )}
      {isSignedIn && target !== 'hero' && (
        <DocumentWriter
          key={kind}
          locale={locale}
          initialKind={kind}
          canUploadImages={isMediaConfigured()}
          action={publish.bind(null, locale, new ObjectId().toHexString())}
        />
      )}
      {isSignedIn && target === 'hero' && !heroSlides && <p className="notice">{t.loadError}</p>}
      {isSignedIn && target === 'hero' && heroSlides && (
        <HeroSlideManager
          locale={locale}
          initialSlides={heroSlides}
          canUploadImages={isMediaConfigured()}
        />
      )}
    </section>
  )
}
