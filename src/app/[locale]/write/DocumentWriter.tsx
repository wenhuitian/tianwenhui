'use client'

import { useActionState, useRef, useState, type ClipboardEvent, type DragEvent } from 'react'
import { Eye, ImagePlus, PenLine } from 'lucide-react'
import { Markdown } from '@/components/Markdown'
import { copy, type Locale } from '@/lib/i18n'
import { prepareImage, uploadImage } from '@/lib/image-upload'
import { insertBlock, markdownImage } from '@/lib/markdown-insert'
import { SECTION_LABELS, WRITABLE_KINDS, type WritableKind } from '@/lib/sections'
import { createUploadTarget } from './actions'

type State = { error?: string }
type Upload = { done: number; total: number }

const BODY_LIMIT = 30000

function imageFiles(list: FileList | null | undefined) {
  return Array.from(list ?? []).filter(file => file.type.startsWith('image/'))
}

export function DocumentWriter({
  locale,
  initialKind,
  canUploadImages,
  action
}: {
  locale: Locale
  initialKind: WritableKind
  canUploadImages: boolean
  action: (state: State, data: FormData) => Promise<State>
}) {
  const t = copy[locale]
  const [state, submit, isPending] = useActionState(action, {})
  const [kind, setKind] = useState<WritableKind>(initialKind)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [body, setBody] = useState('')
  const [isPreview, setPreview] = useState(false)
  const [upload, setUpload] = useState<Upload | null>(null)
  const [uploadError, setUploadError] = useState('')
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  // Where the next image goes during a batch, so several images land in order even while previewing.
  const cursorRef = useRef<number | null>(null)
  const isUploading = upload !== null

  function insertImage(url: string, name: string) {
    const textarea = bodyRef.current
    if (!textarea) return
    const current = textarea.value
    const start = cursorRef.current ?? textarea.selectionStart
    const end = cursorRef.current ?? textarea.selectionEnd
    const next = insertBlock(current, start, end, markdownImage(url, name))
    cursorRef.current = next.cursor
    setBody(next.text)
    requestAnimationFrame(() => {
      textarea.setSelectionRange(next.cursor, next.cursor)
      if (!textarea.hidden) textarea.focus()
    })
  }

  async function uploadFiles(files: File[]) {
    if (!files.length || isUploading || isPending) return
    setUploadError('')
    if (!canUploadImages) return setUploadError(t.imageUnavailable)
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
          insertImage(await uploadImage(signed.target, prepared), file.name)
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

  return (
    <form action={submit}>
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
                onChange={() => setKind(item)}
              />
              {t[SECTION_LABELS[item]]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        {t.documentTitle}
        <input
          className="form-input"
          name="title"
          required
          maxLength={160}
          value={title}
          onChange={event => setTitle(event.target.value)}
          readOnly={isPending}
        />
      </label>
      <label className="field">
        {t.documentSummary}
        <textarea
          className="form-textarea work-writer-summary"
          name="summary"
          rows={2}
          maxLength={500}
          value={summary}
          onChange={event => setSummary(event.target.value)}
          readOnly={isPending}
        />
      </label>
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
              {isUploading ? `${t.imageUploading} ${upload.done}/${upload.total}` : t.imageInsert}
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
        <textarea
          ref={bodyRef}
          aria-label={t.documentBody}
          className="markdown-editor-textarea"
          hidden={isPreview}
          maxLength={BODY_LIMIT}
          name="body"
          rows={15}
          value={body}
          onChange={event => {
            cursorRef.current = null
            setBody(event.target.value)
          }}
          onPaste={handlePaste}
          onDrop={handleDrop}
          readOnly={isPending}
        />
        {isPreview && (
          <div className="markdown-editor-preview">
            {body.trim() ? <Markdown>{body}</Markdown> : <p>{t.documentPreviewEmpty}</p>}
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
      {state.error && (
        <p
          className="error"
          role="alert"
        >
          {state.error}
        </p>
      )}
      <div className="editor-actions">
        <button
          id="work-document-publish-trigger"
          className="button-primary"
          type="submit"
          disabled={isPending || isUploading || !title.trim() || !body.trim() || body.length > BODY_LIMIT}
        >
          {isPending ? t.documentPublishing : t.documentPublish}
        </button>
      </div>
    </form>
  )
}
