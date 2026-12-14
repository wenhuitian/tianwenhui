'use client'

import { useState, useTransition } from 'react'
import { Check, EyeOff, Trash2 } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'
import type { GuestNote } from '@/lib/schema'
import { deleteGuestNote, setGuestNoteState } from './actions'

function dateLabel(value: string, locale: Locale) {
  return value
    ? new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Shanghai'
      }).format(new Date(value))
    : ''
}

export function GuestNoteManager({ locale, notes }: { locale: Locale; notes: GuestNote[] }) {
  const t = copy[locale]
  const [isPending, startTransition] = useTransition()
  const [busyId, setBusyId] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const [error, setError] = useState('')
  const waiting = notes.filter(note => note.status === 'pending')
  const approved = notes.filter(note => note.status === 'approved')

  // The actions refresh the route, so the lists re-render from the server once they finish.
  function run(noteId: string, task: () => Promise<{ ok?: true; error?: string }>) {
    setError('')
    setBusyId(noteId)
    startTransition(async () => {
      try {
        const result = await task()
        if (result.error) setError(result.error)
        else setConfirmId('')
      } catch {
        setError(t.documentActionError)
      } finally {
        setBusyId('')
      }
    })
  }

  function list(items: GuestNote[], title: string, empty: string) {
    return (
      <section className="note-review-group">
        <h2>
          {title}
          <span className="document-folder-count">{items.length}</span>
        </h2>
        {items.length ? (
          <ul className="note-review-list">
            {items.map(note => {
              const isBusy = isPending && busyId === note.id
              return (
                <li
                  key={note.id}
                  className="note-review"
                >
                  <span
                    className={`note-review-swatch is-${note.color}`}
                    aria-hidden="true"
                  />
                  <div className="note-review-main">
                    <p className="note-review-message">{note.message}</p>
                    <p className="document-row-meta">
                      {note.name || t.noteAnonymous}，{dateLabel(note.createdAt, locale)}
                    </p>
                  </div>
                  {confirmId === note.id ? (
                    <div className="document-row-actions">
                      <span className="document-delete-hint">{t.documentDeleteHint}</span>
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmId('')}
                      >
                        {t.documentCancel}
                      </button>
                      <button
                        className="button-primary danger-button"
                        type="button"
                        disabled={isBusy}
                        onClick={() => run(note.id, () => deleteGuestNote(locale, note.id))}
                      >
                        {t.documentDeleteConfirm}
                      </button>
                    </div>
                  ) : (
                    <div className="document-row-actions">
                      {note.status === 'pending' ? (
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={isBusy}
                          onClick={() => run(note.id, () => setGuestNoteState(locale, note.id, 'approved'))}
                        >
                          <Check
                            size={14}
                            aria-hidden="true"
                          />
                          {t.noteApprove}
                        </button>
                      ) : (
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={isBusy}
                          onClick={() => run(note.id, () => setGuestNoteState(locale, note.id, 'pending'))}
                        >
                          <EyeOff
                            size={14}
                            aria-hidden="true"
                          />
                          {t.noteTakeDown}
                        </button>
                      )}
                      <button
                        className="icon-button"
                        type="button"
                        disabled={isBusy}
                        aria-label={t.documentDelete}
                        title={t.documentDelete}
                        onClick={() => {
                          setError('')
                          setConfirmId(note.id)
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="notice">{empty}</p>
        )}
      </section>
    )
  }

  return (
    <div className="note-review-manager">
      <p className="manager-help">{t.noteManagerHelp}</p>
      {error && (
        <p
          className="error"
          role="alert"
        >
          {error}
        </p>
      )}
      {list(waiting, t.noteWaitingList, t.noteWaitingEmpty)}
      {list(approved, t.noteApprovedList, t.noteApprovedEmpty)}
    </div>
  )
}
