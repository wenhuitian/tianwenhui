import { MongoServerError, ObjectId } from 'mongodb'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  deleteRecord,
  getEntryById,
  setGuestNoteStatus,
  insertEntry,
  savePhotoWall,
  saveProfile,
  setEntryStatus,
  updateEntryContent
} from '../../../lib/db'
import { copy } from '../../../lib/i18n'
import { signUpload } from '../../../lib/media'
import type { UploadFolder } from '../../../lib/sections'
import { isWorkWriter } from '../../../lib/work-writer-auth'
import {
  createUploadTarget,
  deleteDocument,
  deleteGuestNote,
  setGuestNoteState,
  publish,
  savePhotoWallSettings,
  saveOwnerProfile,
  setDocumentStatus,
  updateDocument
} from './actions'

vi.mock('../../../lib/db', () => ({
  deleteRecord: vi.fn(),
  getEntryById: vi.fn(),
  insertEntry: vi.fn(),
  savePhotoWall: vi.fn(),
  saveProfile: vi.fn(),
  setEntryStatus: vi.fn(),
  setGuestNoteStatus: vi.fn(),
  updateEntryContent: vi.fn()
}))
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
  tags: [],
  folder: ''
}

// What the editor posts: both languages are always sent, empty when unused.
function form() {
  const data = new FormData()
  data.set('kind', 'work')
  data.set('title.zh', '')
  data.set('summary.zh', '')
  data.set('body.zh', '')
  data.set('title.en', 'A work note')
  data.set('summary.en', '')
  data.set('body.en', body)
  data.set('folder', '')
  data.set('cover', '')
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
    data.set('body.en', '  ')
    await expect(publish('en', documentId, {}, data)).resolves.toEqual({ error: copy.en.documentInvalid })
    expect(insertEntry).not.toHaveBeenCalled()
  })

  it('rejects a language with a title but no body', async () => {
    const data = form()
    data.set('title.zh', '只有标题')
    await expect(publish('en', documentId, {}, data)).resolves.toEqual({ error: copy.en.documentInvalid })
    expect(insertEntry).not.toHaveBeenCalled()
  })

  it('stores both languages, the folder and the cover', async () => {
    const data = form()
    data.set('title.zh', ' 工作笔记 ')
    data.set('summary.zh', '摘要')
    data.set('body.zh', '正文')
    data.set('folder', ' 前端 ')
    data.set('cover', 'https://res.cloudinary.com/demo/image/upload/cover.webp')
    await publish('zh', documentId, {}, data)
    expect(insertEntry).toHaveBeenCalledWith(
      {
        ...entry,
        title: { zh: '工作笔记', en: 'A work note' },
        summary: { zh: '摘要', en: '' },
        body: { zh: '正文', en: body },
        folder: '前端',
        cover: 'https://res.cloudinary.com/demo/image/upload/cover.webp'
      },
      new ObjectId(documentId)
    )
  })

  it('rejects a cover that is not a web image URL', async () => {
    const data = form()
    data.set('cover', 'javascript:alert(1)')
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
    vi.mocked(getEntryById).mockResolvedValue({ ...entry, id: documentId, createdAt: '', updatedAt: '' })
    await publish('en', documentId, {}, form())
    expect(redirect).toHaveBeenCalledWith(`/en/journal/${slug}`)
  })

  it('refuses a retry whose content differs from the stored copy', async () => {
    vi.mocked(insertEntry).mockRejectedValue(new MongoServerError({ code: 11000 }))
    vi.mocked(getEntryById).mockResolvedValue({
      ...entry,
      title: { en: 'Something else' },
      id: documentId,
      createdAt: '',
      updatedAt: ''
    })
    await expect(publish('en', documentId, {}, form())).resolves.toEqual({ error: copy.en.documentPublishError })
    expect(redirect).not.toHaveBeenCalled()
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
    await expect(createUploadTarget('en', '../other' as UploadFolder)).resolves.toEqual({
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

  it('signs photo wall uploads into their own folder', async () => {
    vi.mocked(signUpload).mockReturnValue(target)
    await expect(createUploadTarget('en', 'wall')).resolves.toEqual({ target })
    expect(signUpload).toHaveBeenCalledWith('wall')
  })
})

describe('saving the photo wall', () => {
  const photo = {
    id: 'photo-1',
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/wall.webp',
    title: { zh: '海边', en: 'Seaside' },
    focusX: 40,
    focusY: 60,
    enabled: true
  }

  it('refuses a visitor', async () => {
    vi.mocked(isWorkWriter).mockResolvedValue(false)
    await expect(savePhotoWallSettings('en', { photos: [photo], fillWithDefaults: true })).resolves.toEqual({
      error: copy.en.writerSessionExpired
    })
    expect(savePhotoWall).not.toHaveBeenCalled()
  })

  it('stores the photos in the order they were sent', async () => {
    const second = { ...photo, id: 'photo-2', enabled: false }
    await expect(savePhotoWallSettings('en', { photos: [second, photo], fillWithDefaults: false })).resolves.toEqual({
      ok: true
    })
    expect(savePhotoWall).toHaveBeenCalledWith({ photos: [second, photo], fillWithDefaults: false })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('accepts an empty wall so the homepage uses the built-in photos', async () => {
    await expect(savePhotoWallSettings('en', { photos: [], fillWithDefaults: true })).resolves.toEqual({ ok: true })
    expect(savePhotoWall).toHaveBeenCalledWith({ photos: [], fillWithDefaults: true })
  })

  it.each([
    ['a photo without an image', [{ ...photo, imageUrl: '' }]],
    ['a non-web image URL', [{ ...photo, imageUrl: 'javascript:alert(1)' }]],
    ['duplicate photo ids', [photo, { ...photo }]],
    ['more than 24 photos', Array.from({ length: 25 }, (_, index) => ({ ...photo, id: `photo-${index}` }))],
    ['something that is not a list', 'photos']
  ])('rejects %s', async (_label, photos) => {
    await expect(savePhotoWallSettings('en', { photos, fillWithDefaults: true })).resolves.toEqual({
      error: copy.en.wallInvalid
    })
    expect(savePhotoWall).not.toHaveBeenCalled()
  })

  it('reports a database failure', async () => {
    vi.mocked(savePhotoWall).mockRejectedValue(new Error('Database unavailable'))
    await expect(savePhotoWallSettings('en', { photos: [photo], fillWithDefaults: true })).resolves.toEqual({
      error: copy.en.wallSaveError
    })
  })
})

describe('editing a document', () => {
  const stored = { ...entry, id: documentId, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '' }

  it('refuses a visitor', async () => {
    vi.mocked(isWorkWriter).mockResolvedValue(false)
    await expect(updateDocument('en', documentId, {}, form())).resolves.toEqual({
      error: copy.en.writerSessionExpired
    })
    expect(updateEntryContent).not.toHaveBeenCalled()
  })

  it('saves the new content and keeps the slug and status', async () => {
    vi.mocked(getEntryById).mockResolvedValue({ ...stored, status: 'draft' })
    vi.mocked(updateEntryContent).mockResolvedValue(true)
    const data = form()
    data.set('kind', 'life')
    data.set('folder', 'Travel')
    await expect(updateDocument('en', documentId, {}, data)).resolves.toEqual({ ok: true })
    expect(updateEntryContent).toHaveBeenCalledWith(documentId, {
      kind: 'life',
      title: entry.title,
      summary: entry.summary,
      body: entry.body,
      folder: 'Travel',
      cover: ''
    })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('reports a document that no longer exists', async () => {
    vi.mocked(getEntryById).mockResolvedValue(null)
    await expect(updateDocument('en', documentId, {}, form())).resolves.toEqual({ error: copy.en.documentMissing })
    expect(updateEntryContent).not.toHaveBeenCalled()
  })

  it('rejects a malformed id', async () => {
    await expect(updateDocument('en', 'not-an-id', {}, form())).resolves.toEqual({ error: copy.en.documentInvalid })
    expect(getEntryById).not.toHaveBeenCalled()
  })

  it('rejects a folder name longer than 40 characters', async () => {
    const data = form()
    data.set('folder', 'x'.repeat(41))
    await expect(updateDocument('en', documentId, {}, data)).resolves.toEqual({ error: copy.en.documentInvalid })
  })
})

describe('unpublishing and deleting documents', () => {
  it.each(['draft', 'published'] as const)('sets the status to %s', async status => {
    vi.mocked(setEntryStatus).mockResolvedValue(true)
    await expect(setDocumentStatus('en', documentId, status)).resolves.toEqual({ ok: true })
    expect(setEntryStatus).toHaveBeenCalledWith(documentId, status)
  })

  it('refuses any other status', async () => {
    await expect(setDocumentStatus('en', documentId, 'private' as 'draft')).resolves.toEqual({
      error: copy.en.documentActionError
    })
    expect(setEntryStatus).not.toHaveBeenCalled()
  })

  it('refuses a visitor', async () => {
    vi.mocked(isWorkWriter).mockResolvedValue(false)
    await expect(setDocumentStatus('en', documentId, 'draft')).resolves.toEqual({
      error: copy.en.writerSessionExpired
    })
    await expect(deleteDocument('en', documentId)).resolves.toEqual({ error: copy.en.writerSessionExpired })
    expect(setEntryStatus).not.toHaveBeenCalled()
    expect(deleteRecord).not.toHaveBeenCalled()
  })

  it('deletes a document for good', async () => {
    vi.mocked(deleteRecord).mockResolvedValue(true)
    await expect(deleteDocument('en', documentId)).resolves.toEqual({ ok: true })
    expect(deleteRecord).toHaveBeenCalledWith('entries', documentId)
  })

  it('reports a document that was already deleted', async () => {
    vi.mocked(deleteRecord).mockResolvedValue(false)
    await expect(deleteDocument('en', documentId)).resolves.toEqual({ error: copy.en.documentMissing })
  })
})

describe('saving the profile', () => {
  const profile = {
    name: { zh: '示例姓名', en: 'Example Name' },
    headline: { zh: '前端工程师', en: '' },
    bio: { zh: '简介', en: '' },
    experience: { zh: '', en: '' },
    interests: { zh: '', en: '' },
    contacts: [
      { label: 'GitHub', url: 'https://github.com/example' },
      { label: 'Email', url: 'mailto:me@example.com' }
    ]
  }

  it('refuses a visitor', async () => {
    vi.mocked(isWorkWriter).mockResolvedValue(false)
    await expect(saveOwnerProfile('en', profile)).resolves.toEqual({ error: copy.en.writerSessionExpired })
    expect(saveProfile).not.toHaveBeenCalled()
  })

  it('stores the profile and refreshes public pages', async () => {
    await expect(saveOwnerProfile('en', profile)).resolves.toEqual({ ok: true })
    expect(saveProfile).toHaveBeenCalledWith(profile)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it.each([
    ['a contact without a label', { ...profile, contacts: [{ label: '', url: 'https://example.com' }] }],
    ['a script link', { ...profile, contacts: [{ label: 'x', url: 'javascript:alert(1)' }] }],
    [
      'more than 10 contacts',
      { ...profile, contacts: Array.from({ length: 11 }, () => ({ label: 'x', url: 'https://example.com' })) }
    ]
  ])('rejects %s', async (_label, value) => {
    await expect(saveOwnerProfile('en', value)).resolves.toEqual({ error: copy.en.profileInvalid })
    expect(saveProfile).not.toHaveBeenCalled()
  })

  it('reports a database failure', async () => {
    vi.mocked(saveProfile).mockRejectedValue(new Error('Database unavailable'))
    await expect(saveOwnerProfile('en', profile)).resolves.toEqual({ error: copy.en.profileSaveError })
  })
})

describe('reviewing visitor notes', () => {
  const noteId = new ObjectId().toHexString()

  it('refuses a visitor', async () => {
    vi.mocked(isWorkWriter).mockResolvedValue(false)
    await expect(setGuestNoteState('en', noteId, 'approved')).resolves.toEqual({ error: copy.en.writerSessionExpired })
    await expect(deleteGuestNote('en', noteId)).resolves.toEqual({ error: copy.en.writerSessionExpired })
    expect(setGuestNoteStatus).not.toHaveBeenCalled()
    expect(deleteRecord).not.toHaveBeenCalled()
  })

  it.each(['approved', 'pending'] as const)('sets a note to %s and refreshes the wall', async status => {
    vi.mocked(setGuestNoteStatus).mockResolvedValue(true)
    await expect(setGuestNoteState('en', noteId, status)).resolves.toEqual({ ok: true })
    expect(setGuestNoteStatus).toHaveBeenCalledWith(noteId, status)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('refuses any other status', async () => {
    await expect(setGuestNoteState('en', noteId, 'private' as 'pending')).resolves.toEqual({
      error: copy.en.documentActionError
    })
  })

  it('deletes a note', async () => {
    vi.mocked(deleteRecord).mockResolvedValue(true)
    await expect(deleteGuestNote('en', noteId)).resolves.toEqual({ ok: true })
    expect(deleteRecord).toHaveBeenCalledWith('guest_notes', noteId)
  })

  it('reports a note that no longer exists', async () => {
    vi.mocked(setGuestNoteStatus).mockResolvedValue(false)
    await expect(setGuestNoteState('en', noteId, 'approved')).resolves.toEqual({ error: copy.en.noteMissing })
  })
})
