import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { ObjectId } from 'mongodb'
import { copy, isLocale } from '@/lib/i18n'
import { isMediaConfigured } from '@/lib/media'
import { isWritableKind, SECTION_LABELS, sectionPath } from '@/lib/sections'
import { isWorkWriter, isWriterConfigured } from '@/lib/work-writer-auth'
import { publish, signIn, signOut } from './actions'
import { DocumentWriter } from './DocumentWriter'
import { WriterSignIn } from './WriterSignIn'

export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ kind?: string | string[] }> }
export default async function WriteDocument({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  const { kind: requestedKind } = await searchParams
  const kind = isWritableKind(requestedKind) ? requestedKind : 'work'
  const configured = isWriterConfigured()
  const isSignedIn = configured && (await isWorkWriter())

  return (
    <section className="work-writer">
      <Link
        className="text-link"
        href={`/${locale}/${sectionPath(kind)}`}
      >
        <ArrowLeft
          size={15}
          aria-hidden="true"
        />
        {t[SECTION_LABELS[kind]]}
      </Link>
      <div className="work-writer-heading">
        <h1 className="page-title">{t.writeDocument}</h1>
        {isSignedIn && (
          <form action={signOut.bind(null, locale, kind)}>
            <button
              className="secondary-button"
              type="submit"
            >
              {t.writerSignOut}
            </button>
          </form>
        )}
      </div>
      {!configured && <p className="notice">{t.writerUnavailable}</p>}
      {configured && !isSignedIn && (
        <WriterSignIn
          locale={locale}
          action={signIn.bind(null, locale, kind)}
        />
      )}
      {isSignedIn && (
        <DocumentWriter
          key={kind}
          locale={locale}
          initialKind={kind}
          canUploadImages={isMediaConfigured()}
          action={publish.bind(null, locale, new ObjectId().toHexString())}
        />
      )}
    </section>
  )
}
