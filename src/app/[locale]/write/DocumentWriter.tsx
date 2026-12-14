'use client'

import Link from 'next/link'
import { useRef, useState, useTransition, type ClipboardEvent, type DragEvent, type FormEvent } from 'react'
import { Eye, ImagePlus, PenLine, X } from 'lucide-react'
import { Markdown } from '@/components/Markdown'
import { DOCUMENT_LIMITS, documentFieldName, languageState } from '@/lib/document-form'
import { copy, locales, type Locale, type Localized } from '@/lib/i18n'
import { prepareImage, uploadImage } from '@/lib/image-upload'
import { insertBlock, markdownImage } from '@/lib/markdown-insert'
import { SECTION_LABELS, WRITABLE_KINDS, type WritableKind } from '@/lib/sections'
import { createUploadTarget } from './actions'

type State = { ok?: true; error?: string }
type Upload = { done: number; total: number }
type Copy = { title: string; summary: string; body: string }

export type DocumentDraft = {
  kind: WritableKind
  title: Localized
  summary: Localized
  body: Localized
  folder: string
  cover: string
}

const LANGUAGE_LABELS = { zh: 'languageZh', en: 'languageEn' } as const

function imageFiles(list: FileList | null | undefined) {
  return Array.from(list ?? []).filter(file => file.type.startsWith('image/'))
}

function copiesFrom(draft: DocumentDraft) {
  return Object.fromEntries(
    locales.map(language => [
      language,
      {
        title: draft.title[language] ?? '',
        summary: draft.summary[language] ?? '',
        body: draft.body[language] ?? ''
      }
    ])
  ) as Record<Locale, Copy>
}

// One editor for writing and editing. "create" publishes and opens the new page; "edit" saves in place.
export function DocumentWriter({
  locale,
  mode,
  initial,
  folders,
  canUploadImages,
  viewHref,
  backHref,
  action
}: {
  locale: Locale
  mode: 'create' | 'edit'
  initial: DocumentDraft
  folders: string[]
  canUploadImages: boolean
  viewHref?: string
  backHref?: string
  action: (state: State, data: FormData) => Promise<State>
}) {
  const t = copy[locale]
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<State>({})
  const [kind, setKind] = useState<WritableKind>(initial.kind)
  const [copies, setCopies] = useState(() => copiesFrom(initial))
  const [folder, setFolder] = useState(initial.folder)
  const [cover, setCover] = useState(initial.cover)
  // Starts on the page language when it has content, otherwise on the language the document was written in.
  const [language, setLanguage] = useState<Locale>(() =>
    initial.title[locale] || !locales.some(item => initial.title[item]) ? locale : locale === 'zh' ? 'en' : 'zh'
  )
  const [isPreview, setPreview] = useState(false)
  const [upload, setUpload] = useState<Upload | null>(null)
  const [isCoverUploading, setCoverUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const bodyRefs = useRef<Partial<Record<Locale, HTMLTextAreaElement | null>>>({})
  const fileRef = useRef<HTMLInputElement>(null)
  const coverFileRef = useRef<HTMLInputElement>(null)
  // Where the next image goes during a batch, so several images land in order even while previewing.
  const cursorRef = useRef<number | null>(null)
  const isUploading = upload !== null || isCoverUploading

  const snapshot = JSON.stringify([kind, copies, folder.trim(), cover.trim()])
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot)
  const isDirty = snapshot !== savedSnapshot

  const states = Object.fromEntries(
    locales.map(item => [item, languageState(copies[item].title, copies[item].body)])
  ) as Record<Locale, ReturnType<typeof languageState>>
  const hasPartial = locales.some(item => states[item] === 'partial')
  const hasComplete = locales.some(item => states[item] === 'complete')
  const current = copies[language]

  function edit(target: Locale, value: Partial<Copy>) {
    setState({})
    setCopies(previous => ({ ...previous, [target]: { ...previous[target], ...value } }))
  }

  function insertImage(target: Locale, url: string, name: string) {
    const textarea = bodyRefs.current[target]
    if (!textarea) return
    const value = textarea.value
    const start = cursorRef.current ?? textarea.selectionStart
    const end = cursorRef.current ?? textarea.selectionEnd
    const next = insertBlock(value, start, end, markdownImage(url, name))
    cursorRef.current = next.cursor
    edit(target, { body: next.text })
    requestAnimationFrame(() => {
      textarea.setSelectionRange(next.cursor, next.cursor)
      if (!textarea.hidden) textarea.focus()
    })
  }

  async function uploadFiles(files: File[]) {
    if (!files.length || isUploading || isPending) return
    setUploadError('')
    if (!canUploadImages) return setUploadError(t.imageUnavailable)
    const target = language
    cursorRef.current = null
    setUpload({ done: 0, total: files.length })
    try {
      const signed = await createUploadTarget(locale, kind)
      if ('error' in signed) return setUploadError(signed.error)
      for (const [index, file] of files.entries()) {
        const prepared = await prepareImage(file)
        if (prepared === 'type') {
          setUploadError(t.imageTypeError)
          continue
        }
        if (prepared === 'size') {
          setUploadError(t.imageTooLarge)
          continue
        }
        try {
          insertImage(target, await uploadImage(signed.target, prepared), file.name)
        } catch {
          setUploadError(t.imageUploadError)
        }
        setUpload({ done: index + 1, total: files.length })
      }
    } catch {
      setUploadError(t.imageUploadError)
    } finally {
      cursorRef.current = null
      setUpload(null)
    }
  }

  async function uploadCover(file: File | undefined) {
    if (!file || isUploading || isPending) return
    setUploadError('')
    setCoverUploading(true)
    try {
      const prepared = await prepareImage(file)
      if (prepared === 'type') return setUploadError(t.imageTypeError)
      if (prepared === 'size') return setUploadError(t.imageTooLarge)
      const signed = await createUploadTarget(locale, kind)
      if ('error' in signed) return setUploadError(signed.error)
      setState({})
      setCover(await uploadImage(signed.target, prepared))
    } catch {
      setUploadError(t.imageUploadError)
    } finally {
      setCoverUploading(false)
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = imageFiles(event.clipboardData.files)
    if (!files.length) return
    event.preventDefault()
    void uploadFiles(files)
  }

  function handleDrop(event: DragEvent<HTMLTextAreaElement>) {
    const files = imageFiles(event.dataTransfer.files)
    if (!files.length) return
    event.preventDefault()
    void uploadFiles(files)
  }

  // Submitted by hand rather than through <form action>, so React does not reset the fields after a save.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const submitted = snapshot
    setState({})
    startTransition(async () => {
      // Publishing redirects to the new page, so there may be no result to read.
      const result = (await action({}, data)) ?? {}
      setState(result)
      if (result.ok) setSavedSnapshot(submitted)
    })
  }

  const canSubmit =
    !isPending &&
    !isUploading &&
    hasComplete &&
    !hasPartial &&
    (mode === 'create' || isDirty) &&
    locales.every(item => copies[item].body.length <= DOCUMENT_LIMITS.body)

  return (
    <form
      onSubmit={handleSubmit}
      className="document-writer"
    >
      <fieldset
        className="section-picker"
        disabled={isPending}
      >
        <legend>{t.documentSection}</legend>
        <div className="section-picker-options">
          {WRITABLE_KINDS.map(item => (
            <label
              key={item}
              className={kind === item ? 'active' : ''}
            >
              <input
                type="radio"
                name="kind"
                value={item}
                checked={kind === item}
                onChange={() => {
                  setState({})
                  setKind(item)
                }}
              />
              {t[SECTION_LABELS[item]]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset
        className="section-picker"
        disabled={isPending || upload !== null}
      >
        <legend>{t.documentLanguage}</legend>
        <div className="section-picker-options">
          {locales.map(item => (
            <label
              key={item}
              className={language === item ? 'active' : ''}
            >
              <input
                type="radio"
                name="editor-language"
                value={item}
                checked={language === item}
                onChange={() => {
                  cursorRef.current = null
                  setLanguage(item)
                }}
              />
              {t[LANGUAGE_LABELS[item]]}
              <span
                className={`language-state ${states[item]}`}
                aria-hidden="true"
              />
            </label>
          ))}
        </div>
      </fieldset>
      {states[language] === 'partial' && (
        <p
          className="error document-language-error"
          role="alert"
        >
          {t.documentLanguagePartial}
        </p>
      )}
      {locales.map(item => (
        <div
          key={item}
          hidden={item !== language}
          lang={item}
        >
          <label className="field">
            {t.documentTitle}
            <input
              className="form-input"
              name={documentFieldName('title', item)}
              maxLength={DOCUMENT_LIMITS.title}
              value={copies[item].title}
              onChange={event => edit(item, { title: event.target.value })}
              readOnly={isPending}
            />
          </label>
          <label className="field">
            {t.documentSummary}
            <textarea
              className="form-textarea work-writer-summary"
              name={documentFieldName('summary', item)}
              rows={2}
              maxLength={DOCUMENT_LIMITS.summary}
              value={copies[item].summary}
              onChange={event => edit(item, { summary: event.target.value })}
              readOnly={isPending}
            />
          </label>
        </div>
      ))}
      <div className="markdown-editor">
        <div className="markdown-editor-toolbar">
          <div className="markdown-editor-tools">
            <button
              id="document-image-trigger"
              className="image-upload-button"
              type="button"
              onClick={() => (canUploadImages ? fileRef.current?.click() : setUploadError(t.imageUnavailable))}
              disabled={isUploading || isPending}
              aria-describedby="document-image-status"
            >
              <ImagePlus
                size={14}
                aria-hidden="true"
              />
              {upload ? `${t.imageUploading} ${upload.done}/${upload.total}` : t.imageInsert}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={event => {
                const files = imageFiles(event.target.files)
                event.target.value = ''
                void uploadFiles(files)
              }}
            />
          </div>
          <div className="markdown-editor-modes work-writer-modes">
            <button
              className={isPreview ? '' : 'active'}
              type="button"
              aria-pressed={!isPreview}
              onClick={() => setPreview(false)}
            >
              <PenLine
                size={14}
                aria-hidden="true"
              />
              Markdown
            </button>
            <button
              className={isPreview ? 'active' : ''}
              type="button"
              aria-pressed={isPreview}
              onClick={() => setPreview(true)}
            >
              <Eye
                size={14}
                aria-hidden="true"
              />
              {t.documentPreview}
            </button>
          </div>
        </div>
        {locales.map(item => (
          <textarea
            key={item}
            ref={element => {
              bodyRefs.current[item] = element
            }}
            lang={item}
            aria-label={`${t.documentBody} · ${t[LANGUAGE_LABELS[item]]}`}
            className="markdown-editor-textarea"
            hidden={isPreview || item !== language}
            maxLength={DOCUMENT_LIMITS.body}
            name={documentFieldName('body', item)}
            rows={15}
            value={copies[item].body}
            onChange={event => {
              cursorRef.current = null
              edit(item, { body: event.target.value })
            }}
            onPaste={handlePaste}
            onDrop={handleDrop}
            readOnly={isPending}
          />
        ))}
        {isPreview && (
          <div
            className="markdown-editor-preview"
            lang={language}
          >
            {current.body.trim() ? <Markdown>{current.body}</Markdown> : <p>{t.documentPreviewEmpty}</p>}
          </div>
        )}
      </div>
      <p
        id="document-image-status"
        className={uploadError ? 'error image-upload-status' : 'image-upload-status'}
        role={uploadError ? 'alert' : undefined}
      >
        {uploadError || (canUploadImages ? t.imageHint : t.imageUnavailable)}
      </p>
      <div className="document-settings">
        <label className="field">
          {t.documentFolder}
          <input
            className="form-input"
            name="folder"
            list="document-folder-options"
            maxLength={DOCUMENT_LIMITS.folder}
            value={folder}
            onChange={event => {
              setState({})
              setFolder(event.target.value)
            }}
            readOnly={isPending}
            aria-describedby="document-folder-hint"
          />
          <datalist id="document-folder-options">
            {folders.map(item => (
              <option
                key={item}
                value={item}
              />
            ))}
          </datalist>
          <small id="document-folder-hint">{t.documentFolderHint}</small>
        </label>
        <div className="field">
          <span>{t.documentCover}</span>
          <div className="image-url-input">
            <input
              className="form-input"
              type="url"
              inputMode="url"
              name="cover"
              aria-label={`${t.documentCover} · ${t.wallImageUrl}`}
              placeholder="https://"
              value={cover}
              onChange={event => {
                setState({})
                setCover(event.target.value)
              }}
              readOnly={isPending}
            />
            <button
              id="document-cover-upload-trigger"
              className="secondary-button"
              type="button"
              disabled={isUploading || isPending}
              onClick={() => (canUploadImages ? coverFileRef.current?.click() : setUploadError(t.imageUnavailable))}
            >
              <ImagePlus
                size={15}
                aria-hidden="true"
              />
              {isCoverUploading ? t.imageUploading : t.documentCoverUpload}
            </button>
            <input
              ref={coverFileRef}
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
          {cover.trim() && (
            <div className="document-cover-preview">
              {/* Owner-supplied URLs from any host, so next/image's fixed remote allowlist does not fit here. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cover.trim()}
                alt=""
              />
              <button
                className="icon-button"
                type="button"
                aria-label={t.documentCoverRemove}
                title={t.documentCoverRemove}
                disabled={isPending || isUploading}
                onClick={() => {
                  setState({})
                  setCover('')
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
      {mode === 'edit' && !hasComplete && !hasPartial && <p className="error">{t.documentNeedsLanguage}</p>}
      {state.error && (
        <p
          className="error"
          role="alert"
        >
          {state.error}
        </p>
      )}
      <div className="editor-actions document-writer-actions">
        {backHref && (
          <Link
            className="text-link"
            href={backHref}
          >
            {t.documentBackToList}
          </Link>
        )}
        {viewHref && (
          <Link
            className="text-link"
            href={viewHref}
            target="_blank"
          >
            {t.documentView}
          </Link>
        )}
        {mode === 'edit' && (
          <span
            className="save-status"
            role="status"
          >
            {state.ok ? t.documentSaved : isDirty ? t.documentUnsaved : ''}
          </span>
        )}
        <button
          id={mode === 'create' ? 'work-document-publish-trigger' : 'document-save-trigger'}
          className="button-primary"
          type="submit"
          disabled={!canSubmit}
        >
          {mode === 'create'
            ? isPending
              ? t.documentPublishing
              : t.documentPublish
            : isPending
              ? t.documentSaving
              : t.documentSave}
        </button>
      </div>
    </form>
  )
}
