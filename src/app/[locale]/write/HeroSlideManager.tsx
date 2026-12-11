'use client'

import { useRef, useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'
import { prepareImage, uploadImage } from '@/lib/image-upload'
import type { HeroSlide } from '@/lib/schema'
import { createUploadTarget, saveHeroCarousel } from './actions'

const MAX_SLIDES = 12
type ImageField = 'imageUrl' | 'mobileImageUrl'
type UploadSlot = { id: string; field: ImageField }

// crypto.randomUUID only exists on secure origins, so plain-HTTP previews fall back to a random string.
function slideId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function blankSlide(): HeroSlide {
  return {
    id: slideId(),
    imageUrl: '',
    mobileImageUrl: '',
    title: { zh: '', en: '' },
    location: '',
    date: '',
    focusX: 50,
    focusY: 50,
    overlay: 0.58,
    enabled: true
  }
}

export function HeroSlideManager({
  locale,
  initialSlides,
  canUploadImages
}: {
  locale: Locale
  initialSlides: HeroSlide[]
  canUploadImages: boolean
}) {
  const t = copy[locale]
  const [slides, setSlides] = useState(initialSlides)
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initialSlides))
  const [isSaving, startSaving] = useTransition()
  const [uploading, setUploading] = useState<UploadSlot | null>(null)
  const [missing, setMissing] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  // Which slide and field the open file picker belongs to. Tracked by id so reordering during an upload is safe.
  const slotRef = useRef<UploadSlot | null>(null)
  const isDirty = JSON.stringify(slides) !== savedSnapshot
  const isBusy = isSaving || uploading !== null

  function updateSlide(id: string, value: Partial<HeroSlide>) {
    setMessage('')
    setSlides(current => current.map(slide => (slide.id === id ? { ...slide, ...value } : slide)))
    if (value.imageUrl)
      setMissing(current => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
  }

  function moveSlide(index: number, offset: -1 | 1) {
    const target = index + offset
    if (target < 0 || target >= slides.length) return
    setMessage('')
    setSlides(current => {
      const next = [...current]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function removeSlide(id: string) {
    setMessage('')
    setSlides(current => current.filter(slide => slide.id !== id))
  }

  function chooseImage(slot: UploadSlot) {
    setError('')
    if (!canUploadImages) return setError(t.imageUnavailable)
    slotRef.current = slot
    fileRef.current?.click()
  }

  async function uploadFile(file: File | undefined) {
    const slot = slotRef.current
    slotRef.current = null
    if (!file || !slot) return
    setUploading(slot)
    try {
      const prepared = await prepareImage(file)
      if (prepared === 'type') return setError(t.imageTypeError)
      if (prepared === 'size') return setError(t.imageTooLarge)
      const signed = await createUploadTarget(locale, 'hero')
      if ('error' in signed) return setError(signed.error)
      updateSlide(slot.id, { [slot.field]: await uploadImage(signed.target, prepared) })
    } catch {
      setError(t.imageUploadError)
    } finally {
      setUploading(null)
    }
  }

  function save() {
    setError('')
    setMessage('')
    const withoutImage = new Set(slides.filter(slide => !slide.imageUrl.trim()).map(slide => slide.id))
    setMissing(withoutImage)
    if (withoutImage.size) return setError(t.heroImageMissing)
    const snapshot = slides.map(slide => ({
      ...slide,
      imageUrl: slide.imageUrl.trim(),
      mobileImageUrl: slide.mobileImageUrl.trim()
    }))
    startSaving(async () => {
      const result = await saveHeroCarousel(locale, snapshot)
      if (result.error) return setError(result.error)
      setSlides(snapshot)
      setSavedSnapshot(JSON.stringify(snapshot))
      setMessage(t.heroSaved)
    })
  }

  return (
    <div className="hero-manager">
      <p className="hero-manager-help">{t.heroManagerHelp}</p>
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
      {!slides.length && <p className="notice">{t.heroEmpty}</p>}
      <div className="background-list">
        {slides.map((slide, index) => (
          <article
            className={`background-editor${missing.has(slide.id) ? ' is-missing' : ''}`}
            key={slide.id}
          >
            <div className="background-preview">
              {slide.imageUrl ? (
                <>
                  {/* Owner-supplied URLs from any host, so next/image's fixed remote allowlist does not fit here. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.imageUrl}
                    alt=""
                    style={{ objectPosition: `${slide.focusX}% ${slide.focusY}%` }}
                  />
                  <i
                    className="background-preview-overlay"
                    style={{ background: `rgba(5, 8, 10, ${slide.overlay})` }}
                    aria-hidden="true"
                  />
                </>
              ) : (
                <ImagePlus
                  size={30}
                  aria-hidden="true"
                />
              )}
              <span>
                {String(index + 1).padStart(2, '0')}
                {!slide.enabled && ` · ${t.heroHidden}`}
              </span>
            </div>
            <div className="background-fields">
              {(['imageUrl', 'mobileImageUrl'] as const).map(field => {
                const isUploading = uploading?.id === slide.id && uploading.field === field
                return (
                  <div
                    className="field"
                    key={field}
                  >
                    <span>{field === 'imageUrl' ? t.heroDesktopImage : t.heroMobileImage}</span>
                    <div className="hero-image-input">
                      <input
                        className="form-input"
                        type="url"
                        inputMode="url"
                        aria-label={`${field === 'imageUrl' ? t.heroDesktopImage : t.heroMobileImage} · ${t.heroImageUrl}`}
                        placeholder="https://"
                        value={slide[field]}
                        onChange={event => updateSlide(slide.id, { [field]: event.target.value })}
                        readOnly={isSaving}
                      />
                      <button
                        id={`hero-${field === 'imageUrl' ? 'desktop' : 'mobile'}-upload-trigger-${index + 1}`}
                        className="secondary-button"
                        type="button"
                        disabled={isBusy}
                        onClick={() => chooseImage({ id: slide.id, field })}
                      >
                        <ImagePlus
                          size={15}
                          aria-hidden="true"
                        />
                        {isUploading ? t.imageUploading : t.heroUpload}
                      </button>
                    </div>
                  </div>
                )
              })}
              <div className="hero-pair-grid">
                {(['zh', 'en'] as const).map(language => (
                  <label
                    className="field"
                    key={language}
                  >
                    {t.heroCaption} · {language.toUpperCase()}
                    <input
                      className="form-input"
                      maxLength={80}
                      value={slide.title[language] ?? ''}
                      onChange={event =>
                        updateSlide(slide.id, { title: { ...slide.title, [language]: event.target.value } })
                      }
                      readOnly={isSaving}
                    />
                  </label>
                ))}
              </div>
              <div className="background-settings-grid">
                <label className="field">
                  {t.heroLocation}
                  <input
                    className="form-input"
                    maxLength={80}
                    value={slide.location}
                    onChange={event => updateSlide(slide.id, { location: event.target.value })}
                    readOnly={isSaving}
                  />
                </label>
                <label className="field">
                  {t.heroDate}
                  <input
                    className="form-input"
                    maxLength={30}
                    placeholder="2026.05"
                    value={slide.date}
                    onChange={event => updateSlide(slide.id, { date: event.target.value })}
                    readOnly={isSaving}
                  />
                </label>
                <label className="field hero-check">
                  <input
                    type="checkbox"
                    checked={slide.enabled}
                    onChange={event => updateSlide(slide.id, { enabled: event.target.checked })}
                    disabled={isSaving}
                  />
                  {t.heroEnabled}
                </label>
                <label className="field">
                  {t.heroFocusX}: {slide.focusX}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={slide.focusX}
                    onChange={event => updateSlide(slide.id, { focusX: Number(event.target.value) })}
                    disabled={isSaving}
                  />
                </label>
                <label className="field">
                  {t.heroFocusY}: {slide.focusY}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={slide.focusY}
                    onChange={event => updateSlide(slide.id, { focusY: Number(event.target.value) })}
                    disabled={isSaving}
                  />
                </label>
                <label className="field">
                  {t.heroOverlay}: {Math.round(slide.overlay * 100)}%
                  <input
                    type="range"
                    min="20"
                    max="85"
                    value={Math.round(slide.overlay * 100)}
                    onChange={event => updateSlide(slide.id, { overlay: Number(event.target.value) / 100 })}
                    disabled={isSaving}
                  />
                </label>
              </div>
            </div>
            <div className="background-actions">
              <button
                className="icon-button secondary-button"
                type="button"
                disabled={isBusy || index === 0}
                aria-label={t.heroMoveUp}
                title={t.heroMoveUp}
                onClick={() => moveSlide(index, -1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                className="icon-button secondary-button"
                type="button"
                disabled={isBusy || index === slides.length - 1}
                aria-label={t.heroMoveDown}
                title={t.heroMoveDown}
                onClick={() => moveSlide(index, 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                className="icon-button secondary-button"
                type="button"
                disabled={isBusy}
                aria-label={t.heroDelete}
                title={t.heroDelete}
                onClick={() => removeSlide(slide.id)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
      {error && (
        <p
          className="error"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="editor-actions hero-manager-actions">
        <button
          id="hero-add-trigger"
          className="secondary-button"
          type="button"
          disabled={isBusy || slides.length >= MAX_SLIDES}
          title={slides.length >= MAX_SLIDES ? t.heroLimit : undefined}
          onClick={() => {
            setMessage('')
            setSlides(current => [...current, blankSlide()])
          }}
        >
          <Plus
            size={16}
            aria-hidden="true"
          />
          {t.heroAdd}
        </button>
        <span
          className="hero-manager-status"
          role="status"
        >
          {message || (isDirty ? t.heroUnsaved : '')}
        </span>
        <button
          id="hero-save-trigger"
          className="button-primary"
          type="button"
          disabled={isBusy || !isDirty}
          onClick={save}
        >
          {isSaving ? t.heroSaving : t.heroSave}
        </button>
      </div>
    </div>
  )
}
