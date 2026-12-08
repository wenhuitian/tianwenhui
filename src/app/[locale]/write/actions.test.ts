import { MongoServerError, ObjectId } from 'mongodb'
import { redirect } from 'next/navigation'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getEntry, insertEntry } from '../../../lib/db'
import { copy } from '../../../lib/i18n'
import { signUpload } from '../../../lib/media'
import type { WritableKind } from '../../../lib/sections'
import { isWorkWriter } from '../../../lib/work-writer-auth'
import { createUploadTarget, publish } from './actions'

vi.mock('../../../lib/db', () => ({ getEntry: vi.fn(), insertEntry: vi.fn() }))
vi.mock('../../../lib/media', () => ({ signUpload: vi.fn() }))
vi.mock('../../../lib/work-writer-auth', () => ({
  isWorkWriter: vi.fn(),
  signInWorkWriter: vi.fn(),
  signOutWorkWriter: vi.fn()
}))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))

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
})
