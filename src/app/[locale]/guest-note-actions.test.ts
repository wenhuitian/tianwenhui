import { beforeEach, describe, expect, it, vi } from 'vitest'
import { countPendingGuestNotes, insertGuestNote, takeNoteAttempt } from '../../lib/db'
import { copy } from '../../lib/i18n'
import { submitGuestNote } from './guest-note-actions'

vi.mock('../../lib/db', () => ({ countPendingGuestNotes: vi.fn(), insertGuestNote: vi.fn(), takeNoteAttempt: vi.fn() }))
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers({ 'x-real-ip': '203.0.113.9' })) }))

function form(values: Record<string, string> = {}) {
  const data = new FormData()
  for (const [key, value] of Object.entries({
    message: '你好，网站很好看',
    name: '路过的人',
    color: 'pink',
    website: '',
    ...values
  }))
    data.set(key, value)
  return data
}

beforeEach(() => {
  vi.resetAllMocks()
  process.env.MONGODB_URI = 'mongodb://example'
  vi.mocked(countPendingGuestNotes).mockResolvedValue(0)
  vi.mocked(takeNoteAttempt).mockResolvedValue(true)
})

describe('posting a visitor note', () => {
  it('stores a valid note for review without the raw address', async () => {
    await expect(submitGuestNote('zh', {}, form())).resolves.toEqual({ ok: true })
    expect(insertGuestNote).toHaveBeenCalledWith(
      { message: '你好，网站很好看', name: '路过的人', color: 'pink' },
      expect.stringMatching(/^[0-9a-f]{64}$/)
    )
    expect(JSON.stringify(vi.mocked(insertGuestNote).mock.calls)).not.toContain('203.0.113.9')
  })

  it('pretends to accept a bot that fills the hidden field', async () => {
    await expect(submitGuestNote('zh', {}, form({ website: 'https://spam.example' }))).resolves.toEqual({ ok: true })
    expect(insertGuestNote).not.toHaveBeenCalled()
    expect(takeNoteAttempt).not.toHaveBeenCalled()
  })

  it.each([
    ['an empty note', { message: '   ' }],
    ['a note over 140 characters', { message: 'x'.repeat(141) }],
    ['a note without a name', { name: '  ' }],
    ['a name over 24 characters', { name: 'x'.repeat(25) }],
    ['an unknown colour', { color: 'red' }]
  ])('rejects %s', async (_label, values) => {
    await expect(submitGuestNote('en', {}, form(values))).resolves.toEqual({ error: copy.en.noteInvalid })
    expect(insertGuestNote).not.toHaveBeenCalled()
  })

  it('squeezes runs of blank lines', async () => {
    await submitGuestNote('zh', {}, form({ message: '第一行\r\n\r\n\r\n\r\n第二行' }))
    expect(vi.mocked(insertGuestNote).mock.calls[0][0].message).toBe('第一行\n\n第二行')
  })

  it('limits how often one visitor can post', async () => {
    vi.mocked(takeNoteAttempt).mockResolvedValue(false)
    await expect(submitGuestNote('en', {}, form())).resolves.toEqual({ error: copy.en.noteTooMany })
    expect(insertGuestNote).not.toHaveBeenCalled()
  })

  it('stops taking notes when the review queue is full', async () => {
    vi.mocked(countPendingGuestNotes).mockResolvedValue(200)
    await expect(submitGuestNote('en', {}, form())).resolves.toEqual({ error: copy.en.noteFull })
    expect(insertGuestNote).not.toHaveBeenCalled()
  })

  it('reports a database failure', async () => {
    vi.mocked(insertGuestNote).mockRejectedValue(new Error('down'))
    await expect(submitGuestNote('en', {}, form())).resolves.toEqual({ error: copy.en.noteUnavailable })
  })
})
