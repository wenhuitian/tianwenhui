import { describe, expect, it } from 'vitest'
import { localize } from './i18n'
import { entrySchema, heroSlideSchema, projectSchema } from './schema'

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
  it('validates hero slide focus and overlay boundaries', () => {
    const slide = {
      id: 'slide-1',
      imageUrl: 'https://example.com/image.jpg',
      mobileImageUrl: '',
      title: { zh: '工作空间' },
      location: 'Shanghai',
      date: '2026',
      focusX: 50,
      focusY: 40,
      overlay: 0.58,
      enabled: true
    }
    expect(heroSlideSchema.safeParse(slide).success).toBe(true)
    expect(heroSlideSchema.safeParse({ ...slide, focusX: 101 }).success).toBe(false)
    expect(heroSlideSchema.safeParse({ ...slide, overlay: 0.1 }).success).toBe(false)
  })
})
