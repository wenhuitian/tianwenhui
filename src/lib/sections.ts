import type { Entry } from './schema'

export const WRITABLE_KINDS = ['work', 'life', 'exploration'] as const
export type WritableKind = (typeof WRITABLE_KINDS)[number]

export function isWritableKind(value: unknown): value is WritableKind {
  return WRITABLE_KINDS.includes(value as WritableKind)
}

// Copy keys that match the labels in the main navigation.
export const SECTION_LABELS = { work: 'work', life: 'life', exploration: 'explore' } as const

export function sectionPath(kind: Entry['kind']) {
  if (kind === 'work') return 'work#work-documents'
  return isWritableKind(kind) ? `journal?kind=${kind}` : 'journal'
}
