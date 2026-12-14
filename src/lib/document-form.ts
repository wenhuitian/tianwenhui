// Reads the bilingual document form shared by "write" and "edit". Pure, so the server actions stay thin and testable.
import { locales, type Locale, type Localized } from './i18n'
import { isWritableKind, type WritableKind } from './sections'

export const DOCUMENT_LIMITS = { title: 160, summary: 500, body: 30000, folder: 40 } as const

export type DocumentFields = {
  kind: WritableKind
  title: Localized
  summary: Localized
  body: Localized
  folder: string
  cover: string
}

// Field names posted by the editor, e.g. "title.zh" and "body.en".
export function documentFieldName(field: 'title' | 'summary' | 'body', language: Locale) {
  return `${field}.${language}`
}

// A language counts when it has a title and a body; one without the other is a mistake, not an empty language.
export function languageState(title: string, body: string): 'empty' | 'complete' | 'partial' {
  const hasTitle = Boolean(title.trim())
  const hasBody = Boolean(body.trim())
  if (hasTitle && hasBody) return 'complete'
  return hasTitle || hasBody ? 'partial' : 'empty'
}

function text(data: FormData, name: string) {
  const value = data.get(name)
  if (value === null) return ''
  return typeof value === 'string' ? value : null
}

export function readDocumentForm(data: FormData): DocumentFields | null {
  const kind = data.get('kind')
  const folder = text(data, 'folder')
  const cover = text(data, 'cover')
  if (!isWritableKind(kind) || folder === null || cover === null || folder.trim().length > DOCUMENT_LIMITS.folder)
    return null

  const fields: DocumentFields = {
    kind,
    title: {},
    summary: {},
    body: {},
    folder: folder.trim(),
    cover: cover.trim()
  }
  for (const language of locales) {
    const title = text(data, documentFieldName('title', language))
    const summary = text(data, documentFieldName('summary', language))
    const body = text(data, documentFieldName('body', language))
    if (title === null || summary === null || body === null) return null
    if (
      title.length > DOCUMENT_LIMITS.title ||
      summary.length > DOCUMENT_LIMITS.summary ||
      body.length > DOCUMENT_LIMITS.body
    )
      return null
    const state = languageState(title, body)
    if (state === 'partial') return null
    if (state === 'empty') continue
    fields.title[language] = title.trim()
    fields.summary[language] = summary.trim()
    fields.body[language] = body
  }
  return Object.keys(fields.title).length ? fields : null
}
