'use server'

import { MongoServerError, ObjectId } from 'mongodb'
import { redirect } from 'next/navigation'
import { getEntry, insertEntry } from '../../../lib/db'
import { copy, isLocale, type Locale } from '../../../lib/i18n'
import { signUpload, type UploadTarget } from '../../../lib/media'
import { entrySchema } from '../../../lib/schema'
import { isWritableKind, type WritableKind } from '../../../lib/sections'
import { isWorkWriter, signInWorkWriter, signOutWorkWriter } from '../../../lib/work-writer-auth'

type FormState = { error?: string }

export async function signIn(
  locale: Locale,
  kind: WritableKind,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  if (!isLocale(locale) || !isWritableKind(kind)) return {}
  const t = copy[locale]
  const email = formData.get('email')
  const password = formData.get('password')
  if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length > 1024)
    return { error: t.writerCredentialsError }

  try {
    const result = await signInWorkWriter(email, password)
    if (result === 'credentials') return { error: t.writerCredentialsError }
    if (result === 'rateLimited') return { error: t.writerRateLimited }
    if (result === 'unavailable') return { error: t.writerUnavailable }
  } catch {
    return { error: t.writerUnavailable }
  }
  redirect(`/${locale}/write?kind=${kind}`)
}

export async function signOut(locale: Locale, kind: WritableKind) {
  if (!isLocale(locale) || !isWritableKind(kind)) return
  await signOutWorkWriter()
  redirect(`/${locale}/write?kind=${kind}`)
}

export async function createUploadTarget(
  locale: Locale,
  kind: WritableKind
): Promise<{ target: UploadTarget } | { error: string }> {
  const t = copy[isLocale(locale) ? locale : 'zh']
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!isWritableKind(kind)) return { error: t.imageUploadError }
  const target = signUpload(kind)
  return target ? { target } : { error: t.imageUnavailable }
}

export async function publish(
  locale: Locale,
  documentId: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  if (!isLocale(locale)) return {}
  const t = copy[locale]
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }

  const kind = formData.get('kind')
  const title = formData.get('title')
  const summary = formData.get('summary')
  const body = formData.get('body')
  if (
    !/^[0-9a-f]{24}$/.test(documentId) ||
    !isWritableKind(kind) ||
    typeof title !== 'string' ||
    !title.trim() ||
    title.length > 160 ||
    typeof summary !== 'string' ||
    summary.length > 500 ||
    typeof body !== 'string' ||
    !body.trim() ||
    body.length > 30000
  )
    return { error: t.documentInvalid }

  const slug = `${kind}-${documentId}`
  const parsed = entrySchema.safeParse({
    kind,
    status: 'published',
    slug,
    title: { [locale]: title.trim() },
    summary: { [locale]: summary.trim() },
    body: { [locale]: body },
    tags: []
  })
  if (!parsed.success) return { error: t.documentInvalid }

  try {
    await insertEntry(parsed.data, new ObjectId(documentId))
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000) return { error: t.documentPublishError }
    const existing = await getEntry(slug).catch(() => null)
    if (
      existing?.id !== documentId ||
      existing.kind !== kind ||
      existing.title[locale] !== parsed.data.title[locale] ||
      existing.summary[locale] !== parsed.data.summary[locale] ||
      existing.body[locale] !== body
    )
      return { error: t.documentPublishError }
  }
  redirect(`/${locale}/journal/${slug}`)
}
