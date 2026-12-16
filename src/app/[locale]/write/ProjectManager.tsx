'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, EyeOff, Pencil, Plus, Send, Trash2 } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'
import { projectEditPath } from '@/lib/sections'
import { deleteOwnerProject, reorderOwnerProjects, setOwnerProjectStatus } from './actions'

export type ManagedProject = { id: string; title: string; status: 'published' | 'draft'; date: string }

export function ProjectManager({
  locale,
  projects,
  newId
}: {
  locale: Locale
  projects: ManagedProject[]
  newId: string
}) {
  const t = copy[locale]
  const [isPending, startTransition] = useTransition()
  const [busyId, setBusyId] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const [error, setError] = useState('')
  // Optimistic order while a move is saving; the server list takes over once the route refreshes.
  const [order, setOrder] = useState<string[] | null>(null)
  const rows = order
    ? order.map(id => projects.find(project => project.id === id)).filter((row): row is ManagedProject => Boolean(row))
    : projects

  function run(projectId: string, task: () => Promise<{ ok?: true; error?: string }>, onDone?: () => void) {
    setError('')
    setBusyId(projectId)
    startTransition(async () => {
      try {
        const result = await task()
        if (result.error) setError(result.error)
        else {
          setConfirmId('')
          onDone?.()
        }
      } catch {
        setError(t.documentActionError)
      } finally {
        setBusyId('')
      }
    })
  }

  function move(index: number, offset: -1 | 1) {
    const ids = rows.map(row => row.id)
    const target = index + offset
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    setOrder(ids)
    run(
      ids[target],
      () => reorderOwnerProjects(locale, ids),
      () => setOrder(null)
    )
  }

  return (
    <div className="project-manager">
      <p className="manager-help">{t.projectManagerHelp}</p>
      <div className="editor-actions project-manager-actions">
        <Link
          id="project-new-trigger"
          className="button-primary"
          href={projectEditPath(locale, newId)}
        >
          <Plus
            size={16}
            aria-hidden="true"
          />
          {t.projectNew}
        </Link>
      </div>
      {error && (
        <p
          className="error"
          role="alert"
        >
          {error}
        </p>
      )}
      {rows.length ? (
        <ol className="document-folder-group document-rows project-rows">
          {rows.map((project, index) => {
            const isBusy = isPending && busyId === project.id
            const isPublished = project.status === 'published'
            return (
              <li
                key={project.id}
                className={`document-row${isPublished ? '' : ' is-offline'}`}
              >
                <div className="document-row-main">
                  <Link
                    className="document-row-title"
                    href={projectEditPath(locale, project.id)}
                  >
                    {project.title}
                  </Link>
                  <div className="document-row-meta">
                    <span className={`document-status ${isPublished ? 'published' : 'draft'}`}>
                      {isPublished ? t.projectPublished : t.projectDraft}
                    </span>
                    {project.date && <span>{project.date}</span>}
                  </div>
                </div>
                {confirmId === project.id ? (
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
                      onClick={() => run(project.id, () => deleteOwnerProject(locale, project.id))}
                    >
                      {t.documentDeleteConfirm}
                    </button>
                  </div>
                ) : (
                  <div className="document-row-actions">
                    <button
                      className="icon-button"
                      type="button"
                      disabled={isPending || index === 0}
                      aria-label={t.projectMoveUp}
                      title={t.projectMoveUp}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      className="icon-button"
                      type="button"
                      disabled={isPending || index === rows.length - 1}
                      aria-label={t.projectMoveDown}
                      title={t.projectMoveDown}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                    <Link
                      className="secondary-button"
                      href={projectEditPath(locale, project.id)}
                    >
                      <Pencil
                        size={14}
                        aria-hidden="true"
                      />
                      {t.documentEdit}
                    </Link>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        run(project.id, () =>
                          setOwnerProjectStatus(locale, project.id, isPublished ? 'draft' : 'published')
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
                      {isPublished ? t.projectUnpublish : t.projectPublish}
                    </button>
                    <button
                      className="icon-button"
                      type="button"
                      disabled={isBusy}
                      aria-label={t.documentDelete}
                      title={t.documentDelete}
                      onClick={() => {
                        setError('')
                        setConfirmId(project.id)
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="notice">{t.projectListEmpty}</p>
      )}
    </div>
  )
}
