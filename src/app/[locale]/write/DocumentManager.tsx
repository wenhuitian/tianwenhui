'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { ExternalLink, EyeOff, Folder, Pencil, Send, Trash2 } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'
import type { Entry } from '@/lib/schema'
import { documentEditPath } from '@/lib/sections'
import { deleteDocument, setDocumentStatus } from './actions'

export type ManagedDocument = {
  id: string
  slug: string
  kind: Entry['kind']
  status: Entry['status']
  title: string
  languages: Locale[]
  updated: string
}
export type DocumentFolder = { name: string; documents: ManagedDocument[] }

const STATUS_LABELS = {
  published: 'documentStatusPublished',
  draft: 'documentStatusDraft',
  private: 'documentStatusPrivate'
} as const
const KIND_LABELS = { work: 'work', life: 'life', exploration: 'explore', skill: 'skill', tool: 'tool' } as const

export function DocumentManager({ locale, folders }: { locale: Locale; folders: DocumentFolder[] }) {
  const t = copy[locale]
  const [isPending, startTransition] = useTransition()
  const [busyId, setBusyId] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const [error, setError] = useState('')

  // The actions refresh the route, so the list re-renders from the server once they finish.
  function run(documentId: string, task: () => Promise<{ ok?: true; error?: string }>) {
    setError('')
    setBusyId(documentId)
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

  return (
    <div className="document-manager">
      <p className="manager-help">{t.documentManagerHelp}</p>
      {error && (
        <p
          className="error"
          role="alert"
        >
          {error}
        </p>
      )}
      {!folders.length && <p className="notice">{t.documentListEmpty}</p>}
      {folders.map(folder => (
        <details
          className="document-folder-group"
          key={folder.name}
          open
        >
          <summary>
            <Folder
              size={16}
              aria-hidden="true"
            />
            <span>{folder.name || t.documentUnfiled}</span>
            <span className="document-folder-count">{folder.documents.length}</span>
          </summary>
          <ul className="document-rows">
            {folder.documents.map(document => {
              const isBusy = isPending && busyId === document.id
              const isPublished = document.status === 'published'
              return (
                <li
                  className={`document-row${isPublished ? '' : ' is-offline'}`}
                  key={document.id}
                >
                  <div className="document-row-main">
                    <Link
                      className="document-row-title"
                      href={documentEditPath(locale, document.id)}
                    >
                      {document.title}
                    </Link>
                    <div className="document-row-meta">
                      <span className={`document-status ${document.status}`}>{t[STATUS_LABELS[document.status]]}</span>
                      <span>{t[KIND_LABELS[document.kind]]}</span>
                      <span>{document.languages.map(item => (item === 'zh' ? '中' : 'EN')).join(' / ')}</span>
                      <span>
                        {t.updated} {document.updated}
                      </span>
                    </div>
                  </div>
                  {confirmId === document.id ? (
                    <div
                      className="document-row-actions is-confirming"
                      role="group"
                      aria-label={t.documentDeleteHint}
                    >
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
                        id={`document-delete-confirm-${document.id}`}
                        className="button-primary danger-button"
                        type="button"
                        disabled={isBusy}
                        onClick={() => run(document.id, () => deleteDocument(locale, document.id))}
                      >
                        {t.documentDeleteConfirm}
                      </button>
                    </div>
                  ) : (
                    <div className="document-row-actions">
                      <Link
                        className="secondary-button"
                        href={documentEditPath(locale, document.id)}
                      >
                        <Pencil
                          size={14}
                          aria-hidden="true"
                        />
                        {t.documentEdit}
                      </Link>
                      {isPublished && (
                        <Link
                          className="secondary-button"
                          href={`/${locale}/journal/${document.slug}`}
                          target="_blank"
                        >
                          <ExternalLink
                            size={14}
                            aria-hidden="true"
                          />
                          {t.documentView}
                        </Link>
                      )}
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          run(document.id, () =>
                            setDocumentStatus(locale, document.id, isPublished ? 'draft' : 'published')
                          )
                        }
                      >
                        {isPublished ? (
                          <EyeOff
                            size={14}
                            aria-hidden="true"
                          />
                        ) : (
                          <Send
                            size={14}
                            aria-hidden="true"
                          />
                        )}
                        {isPublished ? t.documentUnpublish : t.documentRepublish}
                      </button>
                      <button
                        className="icon-button"
                        type="button"
                        disabled={isBusy}
                        aria-label={t.documentDelete}
                        title={t.documentDelete}
                        onClick={() => {
                          setError('')
                          setConfirmId(document.id)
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
        </details>
      ))}
    </div>
  )
}
