import type { Entry } from './schema'

export const WRITABLE_KINDS = ['work', 'life', 'exploration'] as const
export type WritableKind = (typeof WRITABLE_KINDS)[number]

export function isWritableKind(value: unknown): value is WritableKind {
  return WRITABLE_KINDS.includes(value as WritableKind)
}

// Cloudinary folders the owner may upload into: one per writable section, plus the homepage photo wall.
export type UploadFolder = WritableKind | 'wall'

export function isUploadFolder(value: unknown): value is UploadFolder {
  return value === 'wall' || isWritableKind(value)
}

// Owner tool views at /write besides the document writer.
export const WRITER_VIEWS = ['documents', 'wall', 'notes', 'profile'] as const
export type WriterView = (typeof WRITER_VIEWS)[number]

export function isWriterView(value: unknown): value is WriterView {
  return WRITER_VIEWS.includes(value as WriterView)
}

// What the owner can open at /write: the writer preset to one section, or one of the other owner views.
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

// Copy keys that match the labels in the main navigation.
export const SECTION_LABELS = { work: 'work', life: 'life', exploration: 'explore' } as const

export function sectionPath(kind: Entry['kind']) {
  if (kind === 'work') return 'work#work-documents'
  return isWritableKind(kind) ? `journal?kind=${kind}` : 'journal'
}
