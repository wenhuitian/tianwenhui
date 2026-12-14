'use server'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { countPendingGuestNotes, insertGuestNote, takeNoteAttempt } from '../../lib/db'
import { copy, isLocale, type Locale } from '../../lib/i18n'
import { guestNoteSchema } from '../../lib/schema'

export type NoteState = { ok?: true; error?: string }

const ATTEMPT_LIMIT = 3
const ATTEMPT_WINDOW = 10 * 60_000
// Stops a flood from filling the review queue; the owner clears it by approving or deleting notes.
const PENDING_LIMIT = 200

// nginx sets X-Real-IP (deploy/nginx.conf.example). Only a salted hash is stored, never the address.
async function visitorKey() {
  const list = await headers()
  const address = list.get('x-real-ip') || list.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  return createHash('sha256')
    .update(`${process.env.SESSION_SECRET ?? 'personal-archive'}:note:${address}`)
    .digest('hex')
}

// Public: anyone can post a note. It stays hidden until the owner approves it at /write?view=notes.
export async function submitGuestNote(locale: Locale, _state: NoteState, formData: FormData): Promise<NoteState> {
  const t = copy[isLocale(locale) ? locale : 'zh']
  // Hidden field that people never fill in. Bots that do get a normal-looking reply and nothing is stored.
  const trap = formData.get('website')
  if (typeof trap === 'string' && trap.trim()) return { ok: true }

  const parsed = guestNoteSchema.safeParse({
    message: formData.get('message') ?? '',
    name: formData.get('name') ?? '',
    color: formData.get('color') ?? ''
  })
  if (!parsed.success) return { error: t.noteInvalid }
  if (!process.env.MONGODB_URI) return { error: t.noteUnavailable }

  try {
    if ((await countPendingGuestNotes()) >= PENDING_LIMIT) return { error: t.noteFull }
    const key = await visitorKey()
    if (!(await takeNoteAttempt(key, ATTEMPT_LIMIT, ATTEMPT_WINDOW))) return { error: t.noteTooMany }
    await insertGuestNote(parsed.data, key)
  } catch {
    return { error: t.noteUnavailable }
  }
  return { ok: true }
}
