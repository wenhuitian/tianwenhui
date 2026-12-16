import type { Entry } from './schema'

// Document categories the owner can publish to. They used to be separate sections of the site and are now
// filters on the documents list.
export const WRITABLE_KINDS = ['work', 'life', 'exploration'] as const
export type WritableKind = (typeof WRITABLE_KINDS)[number]

export function isWritableKind(value: unknown): value is WritableKind {
  return WRITABLE_KINDS.includes(value as WritableKind)
}

// Cloudinary folders the owner may upload into: one per document category, plus the photo wall,
// experience logos and project covers.
export const UPLOAD_FOLDERS = [...WRITABLE_KINDS, 'wall', 'experience', 'projects'] as const
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number]

export function isUploadFolder(value: unknown): value is UploadFolder {
  return UPLOAD_FOLDERS.includes(value as UploadFolder)
}

// Owner tool views at /write besides the document writer, in tab order.
export const WRITER_VIEWS = ['documents', 'experience', 'projects', 'wall', 'notes', 'profile'] as const
export type WriterView = (typeof WRITER_VIEWS)[number]

export function isWriterView(value: unknown): value is WriterView {
  return WRITER_VIEWS.includes(value as WriterView)
}

// What the owner can open at /write: the writer preset to one category, or one of the other owner views.
export type WriterTarget = WritableKind | WriterView

export function isWriterTarget(value: unknown): value is WriterTarget {
  return isWriterView(value) || isWritableKind(value)
}

export function writerPath(locale: string, target: WriterTarget) {
  return isWriterView(target) ? `/${locale}/write?view=${target}` : `/${locale}/write?kind=${target}`
}

export function documentEditPath(locale: string, documentId: string) {
  return `/${locale}/write?view=documents&id=${documentId}`
}

export function projectEditPath(locale: string, projectId: string) {
  return `/${locale}/write?view=projects&id=${projectId}`
}

// Copy keys for the category names.
export const SECTION_LABELS = { work: 'work', life: 'life', exploration: 'explore' } as const

// The documents list, filtered to a category when the document has one of the writable categories.
export function sectionPath(kind: Entry['kind']) {
  return isWritableKind(kind) ? `journal?kind=${kind}` : 'journal'
}

// Homepage sections the header links to, in page order.
export const HOME_SECTIONS = ['experience', 'projects', 'documents', 'contact'] as const
export type HomeSection = (typeof HOME_SECTIONS)[number]
