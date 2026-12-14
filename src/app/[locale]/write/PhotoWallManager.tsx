'use client'

import { useRef, useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'
import { prepareImage, uploadImage } from '@/lib/image-upload'
import { WALL_SIZE, type WallPhoto } from '@/lib/photo-wall'
import { MAX_WALL_PHOTOS, type PhotoWallInput, type WallPhotoInput } from '@/lib/schema'
import { createUploadTarget, savePhotoWallSettings } from './actions'

const LANGUAGES = [
  ['zh', 'languageZh'],
  ['en', 'languageEn']
] as const

// crypto.randomUUID only exists on secure origins, so plain-HTTP previews fall back to a random string.
function photoId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function blankPhoto(): WallPhotoInput {
  return { id: photoId(), imageUrl: '', title: { zh: '', en: '' }, focusX: 50, focusY: 50, enabled: true }
}

export function PhotoWallManager({
  locale,
  initialWall,
  defaults,
  canUploadImages
}: {
  locale: Locale
  initialWall: PhotoWallInput
  defaults: WallPhoto[]
  canUploadImages: boolean
}) {
  const t = copy[locale]
  const [photos, setPhotos] = useState(initialWall.photos)
  const [fillWithDefaults, setFill] = useState(initialWall.fillWithDefaults)
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initialWall))
  const [isSaving, startSaving] = useTransition()
  const [uploadingId, setUploadingId] = useState('')
  const [missing, setMissing] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  // Which photo the open file picker belongs to. Tracked by id so reordering during an upload is safe.
  const targetRef = useRef('')
  const isDirty = JSON.stringify({ photos, fillWithDefaults }) !== savedSnapshot
  const isBusy = isSaving || uploadingId !== ''
  const ownCount = photos.filter(photo => photo.enabled && photo.imageUrl.trim()).length

  function updatePhoto(id: string, value: Partial<WallPhotoInput>) {
    setMessage('')
    setPhotos(current => current.map(photo => (photo.id === id ? { ...photo, ...value } : photo)))
    if (value.imageUrl)
      setMissing(current => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
  }

  function movePhoto(index: number, offset: -1 | 1) {
    const target = index + offset
    if (target < 0 || target >= photos.length) return
    setMessage('')
    setPhotos(current => {
      const next = [...current]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function chooseImage(id: string) {
    setError('')
    if (!canUploadImages) return setError(t.imageUnavailable)
    targetRef.current = id
    fileRef.current?.click()
  }

  async function uploadFile(file: File | undefined) {
    const id = targetRef.current
    targetRef.current = ''
    if (!file || !id) return
    setUploadingId(id)
    try {
      const prepared = await prepareImage(file)
      if (prepared === 'type') return setError(t.imageTypeError)
      if (prepared === 'size') return setError(t.imageTooLarge)
      const signed = await createUploadTarget(locale, 'wall')
      if ('error' in signed) return setError(signed.error)
      updatePhoto(id, { imageUrl: await uploadImage(signed.target, prepared) })
    } catch {
      setError(t.imageUploadError)
    } finally {
      setUploadingId('')
    }
  }

  function save() {
    setError('')
    setMessage('')
    const withoutImage = new Set(photos.filter(photo => !photo.imageUrl.trim()).map(photo => photo.id))
    setMissing(withoutImage)
    if (withoutImage.size) return setError(t.wallImageMissing)
    const snapshot: PhotoWallInput = {
      photos: photos.map(photo => ({
        ...photo,
        imageUrl: photo.imageUrl.trim(),
        title: { zh: photo.title.zh?.trim() ?? '', en: photo.title.en?.trim() ?? '' }
      })),
      fillWithDefaults
    }
    startSaving(async () => {
      const result = await savePhotoWallSettings(locale, snapshot)
      if (result.error) return setError(result.error)
      setPhotos(snapshot.photos)
      setSavedSnapshot(JSON.stringify(snapshot))
      setMessage(t.wallSaved)
    })
  }

  return (
    <div className="wall-manager">
      <p className="manager-help">{t.wallManagerHelp}</p>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void uploadFile(file)
        }}
      />
      <label className="field check-field">
        <input
          type="checkbox"
          checked={fillWithDefaults}
          onChange={event => {
            setMessage('')
            setFill(event.target.checked)
          }}
          disabled={isSaving}
        />
        <span>
          {t.wallFill}
          <small>{t.wallFillHint}</small>
        </span>
      </label>
      {!photos.length && <p className="notice">{t.wallEmpty}</p>}
      <ol className="wall-editor-list">
        {photos.map((photo, index) => (
          <li
            className={`wall-editor${missing.has(photo.id) ? ' is-missing' : ''}`}
            key={photo.id}
          >
            <div className="wall-editor-preview">
              {photo.imageUrl ? (
                // Owner-supplied URLs from any host, so next/image's fixed remote allowlist does not fit here.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo.imageUrl}
                  alt=""
                  style={{ objectPosition: `${photo.focusX}% ${photo.focusY}%` }}
                />
              ) : (
                <ImagePlus
                  size={28}
                  aria-hidden="true"
                />
              )}
              <span>
                {index + 1}
                {!photo.enabled && `，${t.wallHidden}`}
              </span>
            </div>
            <div className="wall-editor-fields">
              <div className="field">
                <span>{t.wallImage}</span>
                <div className="image-url-input">
                  <input
                    className="form-input"
                    type="url"
                    inputMode="url"
                    aria-label={`${t.wallImage} ${index + 1}，${t.wallImageUrl}`}
                    placeholder="https://"
                    value={photo.imageUrl}
                    onChange={event => updatePhoto(photo.id, { imageUrl: event.target.value })}
                    readOnly={isSaving}
                  />
                  <button
                    id={`wall-upload-trigger-${index + 1}`}
                    className="secondary-button"
                    type="button"
                    disabled={isBusy}
                    onClick={() => chooseImage(photo.id)}
                  >
                    <ImagePlus
                      size={15}
                      aria-hidden="true"
                    />
                    {uploadingId === photo.id ? t.imageUploading : t.wallUpload}
                  </button>
                </div>
              </div>
              <div className="pair-grid">
                {LANGUAGES.map(([language, label]) => (
                  <label
                    className="field"
                    key={language}
                  >
                    {t.wallCaption}，{t[label]}
                    <input
                      className="form-input"
                      lang={language}
                      maxLength={80}
                      value={photo.title[language] ?? ''}
                      onChange={event =>
                        updatePhoto(photo.id, { title: { ...photo.title, [language]: event.target.value } })
                      }
                      readOnly={isSaving}
                    />
                  </label>
                ))}
              </div>
              <div className="settings-grid">
                <label className="field">
                  {t.wallFocusX}：{photo.focusX}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={photo.focusX}
                    onChange={event => updatePhoto(photo.id, { focusX: Number(event.target.value) })}
                    disabled={isSaving}
                  />
                </label>
                <label className="field">
                  {t.wallFocusY}：{photo.focusY}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={photo.focusY}
                    onChange={event => updatePhoto(photo.id, { focusY: Number(event.target.value) })}
                    disabled={isSaving}
                  />
                </label>
                <label className="field check-field">
                  <input
                    type="checkbox"
                    checked={photo.enabled}
                    onChange={event => updatePhoto(photo.id, { enabled: event.target.checked })}
                    disabled={isSaving}
                  />
                  <span>{t.wallEnabled}</span>
                </label>
              </div>
            </div>
            <div className="row-actions">
              <button
                className="icon-button"
                type="button"
                disabled={isBusy || index === 0}
                aria-label={t.wallMoveUp}
                title={t.wallMoveUp}
                onClick={() => movePhoto(index, -1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                className="icon-button"
                type="button"
                disabled={isBusy || index === photos.length - 1}
                aria-label={t.wallMoveDown}
                title={t.wallMoveDown}
                onClick={() => movePhoto(index, 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                className="icon-button"
                type="button"
                disabled={isBusy}
                aria-label={t.wallDelete}
                title={t.wallDelete}
                onClick={() => {
                  setMessage('')
                  setPhotos(current => current.filter(item => item.id !== photo.id))
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {error && (
        <p
          className="error"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="editor-actions">
        <button
          id="wall-add-trigger"
          className="secondary-button"
          type="button"
          disabled={isBusy || photos.length >= MAX_WALL_PHOTOS}
          title={photos.length >= MAX_WALL_PHOTOS ? t.wallLimit : undefined}
          onClick={() => {
            setMessage('')
            setPhotos(current => [...current, blankPhoto()])
          }}
        >
          <Plus
            size={16}
            aria-hidden="true"
          />
          {t.wallAdd}
        </button>
        <span
          className="save-status"
          role="status"
        >
          {message || (isDirty ? t.wallUnsaved : '')}
        </span>
        <button
          id="wall-save-trigger"
          className="button-primary"
          type="button"
          disabled={isBusy || !isDirty}
          onClick={save}
        >
          {isSaving ? t.wallSaving : t.wallSave}
        </button>
      </div>
      {fillWithDefaults && (
        <section className="wall-defaults">
          <h2>{t.wallDefaults}</h2>
          <p className="manager-help">{t.wallDefaultsHelp}</p>
          <ol className="wall-defaults-grid">
            {defaults.slice(0, WALL_SIZE).map((photo, index) => (
              <li
                key={photo.key}
                className={index >= WALL_SIZE - ownCount ? 'is-unused' : ''}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.src}
                  alt={photo.title[locale] ?? ''}
                  loading="lazy"
                />
                <span>{photo.title[locale]}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}
