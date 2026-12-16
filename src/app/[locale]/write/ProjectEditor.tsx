'use client'

import Link from 'next/link'
import { useRef, useState, useTransition } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { copy, type Locale, type Localized } from '@/lib/i18n'
import { prepareImage, uploadImage } from '@/lib/image-upload'
import { writerPath } from '@/lib/sections'
import { createUploadTarget, saveOwnerProject } from './actions'

export type ProjectDraft = {
  status: 'published' | 'draft'
  title: Localized
  summary: Localized
  body: Localized
  role: Localized
  outcome: Localized
  cover: string
  tags: string[]
  links: string[]
  date: string
}

const LANGUAGES = [
  ['zh', 'languageZh'],
  ['en', 'languageEn']
] as const
type TextField = 'title' | 'summary' | 'role' | 'outcome' | 'body'
const FIELDS: {
  key: TextField
  label: 'projectTitle' | 'projectSummary' | 'projectRole' | 'projectOutcome' | 'projectBody'
  max: number
  rows?: number
}[] = [
  { key: 'title', label: 'projectTitle', max: 160 },
  { key: 'summary', label: 'projectSummary', max: 300 },
  { key: 'role', label: 'projectRole', max: 500, rows: 2 },
  { key: 'outcome', label: 'projectOutcome', max: 1000, rows: 3 },
  { key: 'body', label: 'projectBody', max: 30000, rows: 10 }
]

type Form = Omit<ProjectDraft, 'tags' | 'links'> & { tags: string; links: string }

function toForm(draft: ProjectDraft): Form {
  return { ...draft, tags: draft.tags.join('，'), links: draft.links.join('\n') }
}

function toProject(form: Form): ProjectDraft {
  const text = (value: Localized, multiline = false) => ({
    zh: multiline ? (value.zh ?? '').trimEnd() : (value.zh ?? '').trim(),
    en: multiline ? (value.en ?? '').trimEnd() : (value.en ?? '').trim()
  })
  return {
    status: form.status,
    title: text(form.title),
    summary: text(form.summary),
    role: text(form.role, true),
    outcome: text(form.outcome, true),
    body: text(form.body, true),
    cover: form.cover.trim(),
    date: form.date.trim(),
    // Chinese and Latin commas both separate tags.
    tags: Array.from(
      new Set(
        form.tags
          .split(/[,，、]/)
          .map(tag => tag.trim())
          .filter(Boolean)
      )
    ),
    links: form.links
      .split('\n')
      .map(link => link.trim())
      .filter(Boolean)
  }
}

export function ProjectEditor({
  locale,
  projectId,
  initial,
  isNew,
  canUploadImages
}: {
  locale: Locale
  projectId: string
  initial: ProjectDraft
  isNew: boolean
  canUploadImages: boolean
}) {
  const t = copy[locale]
  const [form, setForm] = useState(() => toForm(initial))
  const [savedSnapshot, setSavedSnapshot] = useState(() => (isNew ? '' : JSON.stringify(toProject(toForm(initial)))))
  const [isSaving, startSaving] = useTransition()
  const [isUploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const project = toProject(form)
  const isDirty = JSON.stringify(project) !== savedSnapshot
  const hasTitle = Boolean(project.title.zh || project.title.en)

  function edit(patch: Partial<Form>) {
    setMessage('')
    setError('')
    setForm(current => ({ ...current, ...patch }))
  }

  async function uploadCover(file: File | undefined) {
    if (!file) return
    setError('')
    setUploading(true)
    try {
      const prepared = await prepareImage(file)
      if (prepared === 'type') return setError(t.imageTypeError)
      if (prepared === 'size') return setError(t.imageTooLarge)
      const signed = await createUploadTarget(locale, 'projects')
      if ('error' in signed) return setError(signed.error)
      edit({ cover: await uploadImage(signed.target, prepared) })
    } catch {
      setError(t.imageUploadError)
    } finally {
      setUploading(false)
    }
  }

  function save() {
    setError('')
    setMessage('')
    const snapshot = project
    startSaving(async () => {
      const result = await saveOwnerProject(locale, projectId, snapshot)
      if (result.error) return setError(result.error)
      setSavedSnapshot(JSON.stringify(snapshot))
      setMessage(t.projectSaved)
    })
  }

  return (
    <div className="project-editor">
      {FIELDS.map(field => (
        <div
          className="pair-grid"
          key={field.key}
        >
          {LANGUAGES.map(([language, label]) => (
            <label
              className="field"
              key={language}
            >
              {t[field.label]}，{t[label]}
              {field.rows ? (
                <textarea
                  className={`form-textarea${field.key === 'body' ? ' project-body' : ''}`}
                  lang={language}
                  rows={field.rows}
                  maxLength={field.max}
                  value={form[field.key][language] ?? ''}
                  onChange={event => edit({ [field.key]: { ...form[field.key], [language]: event.target.value } })}
                  readOnly={isSaving}
                />
              ) : (
                <input
                  className="form-input"
                  lang={language}
                  maxLength={field.max}
                  value={form[field.key][language] ?? ''}
                  onChange={event => edit({ [field.key]: { ...form[field.key], [language]: event.target.value } })}
                  readOnly={isSaving}
                />
              )}
            </label>
          ))}
        </div>
      ))}
      <div className="field">
        <span>{t.projectCover}</span>
        <div className="image-url-input">
          <input
            className="form-input"
            type="url"
            inputMode="url"
            placeholder="https://"
            aria-label={`${t.projectCover}，${t.wallImageUrl}`}
            value={form.cover}
            onChange={event => edit({ cover: event.target.value })}
            readOnly={isSaving}
          />
          <button
            className="secondary-button"
            type="button"
            disabled={isSaving || isUploading}
            onClick={() => (canUploadImages ? fileRef.current?.click() : setError(t.imageUnavailable))}
          >
            <ImagePlus
              size={15}
              aria-hidden="true"
            />
            {isUploading ? t.imageUploading : t.projectCoverUpload}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              void uploadCover(file)
            }}
          />
        </div>
        {project.cover && (
          <div className="document-cover-preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={project.cover}
              alt=""
            />
            <button
              className="icon-button"
              type="button"
              aria-label={t.documentCoverRemove}
              title={t.documentCoverRemove}
              onClick={() => edit({ cover: '' })}
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="pair-grid">
        <label className="field">
          {t.projectTags}
          <input
            className="form-input"
            value={form.tags}
            onChange={event => edit({ tags: event.target.value })}
            readOnly={isSaving}
          />
        </label>
        <label className="field">
          {t.projectDate}
          <input
            className="form-input"
            maxLength={30}
            placeholder="2026.06"
            value={form.date}
            onChange={event => edit({ date: event.target.value })}
            readOnly={isSaving}
          />
        </label>
      </div>
      <label className="field">
        {t.projectLinks}
        <textarea
          className="form-textarea"
          rows={3}
          placeholder="https://github.com/…"
          value={form.links}
          onChange={event => edit({ links: event.target.value })}
          readOnly={isSaving}
        />
      </label>
      <fieldset
        className="section-picker"
        disabled={isSaving}
      >
        <legend>{t.projectStatus}</legend>
        <div className="section-picker-options">
          {(['published', 'draft'] as const).map(status => (
            <label
              key={status}
              className={form.status === status ? 'active' : ''}
            >
              <input
                type="radio"
                name="project-status"
                value={status}
                checked={form.status === status}
                onChange={() => edit({ status })}
              />
              {status === 'published' ? t.projectPublished : t.projectDraft}
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <p
          className="error"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="editor-actions">
        <Link
          className="text-link"
          href={writerPath(locale, 'projects')}
        >
          {t.projectBack}
        </Link>
        <span
          className="save-status"
          role="status"
        >
          {message || (isDirty && savedSnapshot ? t.projectUnsaved : '')}
        </span>
        <button
          id="project-save-trigger"
          className="button-primary"
          type="button"
          disabled={isSaving || isUploading || !hasTitle || !isDirty}
          onClick={save}
        >
          {isSaving ? t.projectSaving : t.projectSave}
        </button>
      </div>
    </div>
  )
}
