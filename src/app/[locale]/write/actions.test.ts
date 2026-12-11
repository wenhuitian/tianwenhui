import { MongoServerError, ObjectId } from 'mongodb'
import { redirect } from 'next/navigation'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getEntry, insertEntry, saveHeroSlides } from '../../../lib/db'
import { copy } from '../../../lib/i18n'
import { signUpload } from '../../../lib/media'
import type { WritableKind } from '../../../lib/sections'
import { isWorkWriter } from '../../../lib/work-writer-auth'
import { createUploadTarget, publish, saveHeroCarousel } from './actions'

vi.mock('../../../lib/db', () => ({ getEntry: vi.fn(), insertEntry: vi.fn(), saveHeroSlides: vi.fn() }))
vi.mock('../../../lib/media', () => ({ signUpload: vi.fn() }))
vi.mock('../../../lib/work-writer-auth', () => ({
  isWorkWriter: vi.fn(),
  signInWorkWriter: vi.fn(),
  signOutWorkWriter: vi.fn()
}))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const documentId = new ObjectId().toHexString()
const slug = `work-${documentId}`
const body = '## Notes\n\n```ts\nconst example = 1\n```'
const entry = {
  kind: 'work' as const,
  status: 'published' as const,
  slug,
  title: { en: 'A work note' },
  summary: { en: '' },
  body: { en: body },
  cover: '',
  featured: false,
  tags: []
}

function form() {
  const data = new FormData()
  data.set('kind', 'work')
  data.set('title', 'A work note')
  data.set('summary', '')
  data.set('body', body)
  return data
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(isWorkWriter).mockResolvedValue(true)
})

describe('publishing documents', () => {
  it('rejects an unauthenticated write', async () => {
    vi.mocked(isWorkWriter).mockResolvedValue(false)
    await expect(publish('en', documentId, {}, form())).resolves.toEqual({ error: copy.en.writerSessionExpired })
    expect(insertEntry).not.toHaveBeenCalled()
  })

  it('rejects a blank body', async () => {
    const data = form()
    data.set('body', '  ')
    await expect(publish('en', documentId, {}, data)).resolves.toEqual({ error: copy.en.documentInvalid })
    expect(insertEntry).not.toHaveBeenCalled()
  })

  it('stores Markdown as a published work entry and opens it', async () => {
    await publish('en', documentId, {}, form())
    expect(insertEntry).toHaveBeenCalledWith(entry, new ObjectId(documentId))
    expect(redirect).toHaveBeenCalledWith(`/en/journal/${slug}`)
  })

  it.each(['life', 'exploration'])('stores a document in the %s section', async kind => {
    const data = form()
    data.set('kind', kind)
    await publish('en', documentId, {}, data)
    expect(insertEntry).toHaveBeenCalledWith(
      { ...entry, kind, slug: `${kind}-${documentId}` },
      new ObjectId(documentId)
    )
    expect(redirect).toHaveBeenCalledWith(`/en/journal/${kind}-${documentId}`)
  })

  it.each(['skill', ''])('rejects the section "%s"', async kind => {
    const data = form()
    data.set('kind', kind)
    await expect(publish('en', documentId, {}, data)).resolves.toEqual({ error: copy.en.documentInvalid })
    expect(insertEntry).not.toHaveBeenCalled()
  })

  it('opens the existing document when the same publication is retried', async () => {
    vi.mocked(insertEntry).mockRejectedValue(new MongoServerError({ code: 11000 }))
    vi.mocked(getEntry).mockResolvedValue({ ...entry, id: documentId, createdAt: '', updatedAt: '' })
    await publish('en', documentId, {}, form())
    expect(redirect).toHaveBeenCalledWith(`/en/journal/${slug}`)
  })

  it('keeps the writer on the form when the database rejects the write', async () => {
    vi.mocked(insertEntry).mockRejectedValue(new Error('Database unavailable'))
    await expect(publish('en', documentId, {}, form())).resolves.toEqual({ error: copy.en.documentPublishError })
    expect(redirect).not.toHaveBeenCalled()
  })
})

describe('creating an image upload target', () => {
  const target = { url: 'https://api.cloudinary.com/v1_1/demo/image/upload', fields: { signature: 'signed' } }

  it('refuses to sign for a visitor', async () => {
    vi.mocked(isWorkWriter).mockResolvedValue(false)
    await expect(createUploadTarget('en', 'life')).resolves.toEqual({ error: copy.en.writerSessionExpired })
    expect(signUpload).not.toHaveBeenCalled()
  })

  it('refuses an unknown section', async () => {
    await expect(createUploadTarget('en', '../other' as WritableKind)).resolves.toEqual({
      error: copy.en.imageUploadError
    })
    expect(signUpload).not.toHaveBeenCalled()
  })

  it('reports a missing image service', async () => {
    vi.mocked(signUpload).mockReturnValue(null)
    await expect(createUploadTarget('en', 'life')).resolves.toEqual({ error: copy.en.imageUnavailable })
  })

  it('signs for the owner', async () => {
    vi.mocked(signUpload).mockReturnValue(target)
    await expect(createUploadTarget('en', 'life')).resolves.toEqual({ target })
    expect(signUpload).toHaveBeenCalledWith('life')
  })

  it('signs carousel uploads into their own folder', async () => {
    vi.mocked(signUpload).mockReturnValue(target)
    await expect(createUploadTarget('en', 'hero')).resolves.toEqual({ target })
    expect(signUpload).toHaveBeenCalledWith('hero')
  })
})

describe('saving the homepage carousel', () => {
  const slide = {
    id: 'slide-1',
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/hero.webp',
    mobileImageUrl: '',
    title: { zh: '海边', en: 'Seaside' },
    location: 'Qingdao',
    date: '2026.05',
    focusX: 40,
    focusY: 60,
    overlay: 0.5,
    enabled: true
  }

  it('refuses a visitor', async () => {
    vi.mocked(isWorkWriter).mockResolvedValue(false)
    await expect(saveHeroCarousel('en', [slide])).resolves.toEqual({ error: copy.en.writerSessionExpired })
    expect(saveHeroSlides).not.toHaveBeenCalled()
  })

  it('stores the slides in the order they were sent', async () => {
    const second = { ...slide, id: 'slide-2', enabled: false }
    await expect(saveHeroCarousel('en', [second, slide])).resolves.toEqual({ ok: true })
    expect(saveHeroSlides).toHaveBeenCalledWith([second, slide])
  })

  it('accepts an empty carousel so the homepage falls back to the default image', async () => {
    await expect(saveHeroCarousel('en', [])).resolves.toEqual({ ok: true })
    expect(saveHeroSlides).toHaveBeenCalledWith([])
  })

  it.each([
    ['a slide without an image', [{ ...slide, imageUrl: '' }]],
    ['a non-web image URL', [{ ...slide, imageUrl: 'javascript:alert(1)' }]],
    ['duplicate slide ids', [slide, { ...slide }]],
    ['more than 12 slides', Array.from({ length: 13 }, (_, index) => ({ ...slide, id: `slide-${index}` }))],
    ['something that is not a list', 'slides']
  ])('rejects %s', async (_label, slides) => {
    await expect(saveHeroCarousel('en', slides)).resolves.toEqual({ error: copy.en.heroInvalid })
    expect(saveHeroSlides).not.toHaveBeenCalled()
  })

  it('reports a database failure', async () => {
    vi.mocked(saveHeroSlides).mockRejectedValue(new Error('Database unavailable'))
    await expect(saveHeroCarousel('en', [slide])).resolves.toEqual({ error: copy.en.heroSaveError })
  })
})
