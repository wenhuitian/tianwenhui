import { describe, expect, it } from 'vitest'
import { localize } from './i18n'
import { entrySchema, projectSchema, wallPhotoSchema } from './schema'

describe('localized content', () => {
  it('falls back to an available translation', () => {
    expect(localize({ zh: '记录' }, 'en')).toEqual({ text: '记录', isFallback: true })
  })
  it('uses the requested translation when present', () => {
    expect(localize({ zh: '记录', en: 'Notes' }, 'en')).toEqual({ text: 'Notes', isFallback: false })
  })
})
describe('content validation', () => {
  const entry = {
    kind: 'tool',
    status: 'private',
    slug: 'my-tool',
    title: { zh: '工具' },
    summary: {},
    body: { zh: '正文' },
    tags: [],
    cover: '',
    featured: false
  }
  it('allows a complete single-language private note', () => {
    expect(entrySchema.safeParse(entry).success).toBe(true)
  })
  it('rejects partial translation', () => {
    expect(entrySchema.safeParse({ ...entry, body: {} }).success).toBe(false)
  })
  it('rejects unsafe cover protocols', () => {
    expect(entrySchema.safeParse({ ...entry, cover: 'javascript:alert(1)' }).success).toBe(false)
  })
  it('does not allow private projects', () => {
    expect(projectSchema.safeParse({ ...entry, status: 'private' }).success).toBe(false)
  })
  it('validates photo wall focus, caption and image boundaries', () => {
    const photo = {
      id: 'photo-1',
      imageUrl: 'https://example.com/image.jpg',
      title: { zh: '工作空间' },
      focusX: 50,
      focusY: 40,
      enabled: true
    }
    expect(wallPhotoSchema.safeParse(photo).success).toBe(true)
    expect(wallPhotoSchema.safeParse({ ...photo, focusX: 101 }).success).toBe(false)
    expect(wallPhotoSchema.safeParse({ ...photo, imageUrl: 'javascript:alert(1)' }).success).toBe(false)
    expect(wallPhotoSchema.safeParse({ ...photo, title: { zh: 'x'.repeat(81) } }).success).toBe(false)
  })
})
