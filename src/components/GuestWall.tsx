'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { submitGuestNote } from '@/app/[locale]/guest-note-actions'
import { copy, type Locale } from '@/lib/i18n'
import { NOTE_COLORS, NOTE_LIMITS, type GuestNote } from '@/lib/schema'

type Color = (typeof NOTE_COLORS)[number]
type ShownNote = Pick<GuestNote, 'id' | 'message' | 'name' | 'color' | 'createdAt'> & { isMine?: boolean }

const COLOR_LABELS = { yellow: 'noteYellow', pink: 'notePink', blue: 'noteBlue', green: 'noteGreen' } as const

// A steady tilt per note, so the wall looks pinned by hand but does not reshuffle on every render.
function tilt(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return ((Math.abs(hash) % 70) - 35) / 10
}

function dateLabel(value: string, locale: Locale) {
  return value
    ? new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'Asia/Shanghai'
      }).format(new Date(value))
    : ''
}

export function GuestWall({ locale, notes }: { locale: Locale; notes: GuestNote[] }) {
  const t = copy[locale]
  const [message, setMessage] = useState('')
  const [name, setName] = useState('')
  const [color, setColor] = useState<Color>('yellow')
  const [mine, setMine] = useState<ShownNote[]>([])
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [isPending, startTransition] = useTransition()
  const shown: ShownNote[] = [...mine, ...notes]

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setError('')
    setSent(false)
    startTransition(async () => {
      const result = await submitGuestNote(locale, {}, data)
      if (result.error) return setError(result.error)
      // Shown to this visitor only, marked as waiting, until the owner approves it.
      setMine(current => [
        {
          id: `mine-${Date.now()}`,
          message: message.trim(),
          name: name.trim(),
          color,
          createdAt: new Date().toISOString(),
          isMine: true
        },
        ...current
      ])
      setMessage('')
      setSent(true)
    })
  }

  return (
    <div className="guest-wall">
      <div className="guest-wall-board">
        {shown.length ? (
          <ul className="guest-notes">
            {shown.map(note => (
              <li
                key={note.id}
                className={`guest-note is-${note.color}${note.isMine ? ' is-mine' : ''}`}
                style={{ '--tilt': `${tilt(note.id)}deg` } as React.CSSProperties}
              >
                <p className="guest-note-message">{note.message}</p>
                <p className="guest-note-meta">
                  {note.name || t.noteAnonymous}，{dateLabel(note.createdAt, locale)}
                </p>
                {note.isMine && <span className="guest-note-badge">{t.noteWaiting}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">{t.noteEmpty}</p>
        )}
      </div>
      <form
        className="guest-form"
        onSubmit={submit}
      >
        <h3>{t.noteFormTitle}</h3>
        <label className="field">
          {t.noteMessage}
          <textarea
            className="form-textarea"
            name="message"
            required
            rows={4}
            maxLength={NOTE_LIMITS.message}
            value={message}
            onChange={event => {
              setSent(false)
              setMessage(event.target.value)
            }}
            readOnly={isPending}
            aria-describedby="guest-note-count"
          />
          <small id="guest-note-count">
            {message.length} / {NOTE_LIMITS.message}
          </small>
        </label>
        <label className="field">
          {t.noteName}
          <input
            className="form-input"
            name="name"
            required
            maxLength={NOTE_LIMITS.name}
            value={name}
            onChange={event => setName(event.target.value)}
            readOnly={isPending}
            autoComplete="nickname"
          />
        </label>
        <fieldset className="guest-colors">
          <legend>{t.noteColor}</legend>
          {NOTE_COLORS.map(item => (
            <label
              key={item}
              className={`guest-color is-${item}`}
              title={t[COLOR_LABELS[item]]}
            >
              <input
                type="radio"
                name="color"
                value={item}
                checked={color === item}
                onChange={() => setColor(item)}
              />
              <span className="sr-only">{t[COLOR_LABELS[item]]}</span>
            </label>
          ))}
        </fieldset>
        {/* Bots fill every field; people never see this one. */}
        <div
          className="guest-trap"
          aria-hidden="true"
        >
          <label>
            Website
            <input
              name="website"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </label>
        </div>
        {error && (
          <p
            className="error"
            role="alert"
          >
            {error}
          </p>
        )}
        {sent && (
          <p
            className="guest-form-sent"
            role="status"
          >
            {t.noteSent}
          </p>
        )}
        <button
          className="button-primary"
          type="submit"
          disabled={isPending || !message.trim() || !name.trim()}
        >
          {isPending ? t.notePosting : t.notePost}
        </button>
        <p className="guest-form-note">{t.noteReviewHint}</p>
      </form>
    </div>
  )
}
