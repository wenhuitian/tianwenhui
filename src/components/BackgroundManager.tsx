'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, Plus, Save, Trash2 } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'
import type { HeroSlide } from '@/lib/schema'

function blankSlide(): HeroSlide {
  return {
    id: crypto.randomUUID(),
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

export function BackgroundManager({ locale, initialSlides }: { locale: Locale; initialSlides: HeroSlide[] }) {
  const t = copy[locale]
  const [slides, setSlides] = useState(initialSlides)
  const [isBusy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function updateSlide(index: number, value: Partial<HeroSlide>) {
    setSlides(current => current.map((slide, slideIndex) => (slideIndex === index ? { ...slide, ...value } : slide)))
  }

  function moveSlide(index: number, offset: -1 | 1) {
    const target = index + offset
    if (target < 0 || target >= slides.length) return
    setSlides(current => {
      const next = [...current]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  async function upload(file: File, index: number, field: 'imageUrl' | 'mobileImageUrl') {
    setBusy(true)
    setError('')
    const form = new FormData()
    form.append('file', file)
    try {
      const response = await fetch('/api/admin/upload', { method: 'POST', body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || t.uploadError)
      updateSlide(index, { [field]: result.url })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.uploadError)
    } finally {
      setBusy(false)
    }
  }

  async function saveSlides() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const response = await fetch('/api/admin/backgrounds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slides })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : JSON.stringify(result.error))
      setMessage(t.saved)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="background-manager">
      <p className="admin-help">{t.backgroundHelp}</p>
      {error && <p className="error">{error}</p>}
      {message && <p className="notice">{message}</p>}
      <div className="editor-actions">
        <button
          className="button-primary"
          type="button"
          onClick={() => setSlides(current => [...current, blankSlide()])}
        >
          <Plus size={16} />
          {t.newBackground}
        </button>
        <button
          id="background-save-trigger"
          className="secondary-button"
          type="button"
          disabled={isBusy}
          onClick={saveSlides}
        >
          <Save size={16} />
          {t.save}
        </button>
      </div>
      <div className="background-list">
        {slides.map((slide, index) => (
          <article
            className="background-editor"
            key={slide.id}
          >
            <div className="background-preview">
              {slide.imageUrl ? (
                // The owner can enter any image URL, so Next Image's fixed remote host allowlist is not suitable here.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={slide.imageUrl}
                  alt=""
                  style={{ objectPosition: `${slide.focusX}% ${slide.focusY}%` }}
                />
              ) : (
                <ImagePlus
                  size={30}
                  aria-hidden="true"
                />
              )}
              <span>{String(index + 1).padStart(2, '0')}</span>
            </div>
            <div className="background-fields">
              <div className="editor-grid">
                <label className="field">
                  {t.backgroundImage}
                  <input
                    className="form-input"
                    value={slide.imageUrl}
                    onChange={event => updateSlide(index, { imageUrl: event.target.value })}
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={isBusy}
                    onChange={event => {
                      const file = event.target.files?.[0]
                      if (file) void upload(file, index, 'imageUrl')
                    }}
                  />
                </label>
                <label className="field">
                  {t.mobileBackgroundImage}
                  <input
                    className="form-input"
                    value={slide.mobileImageUrl}
                    onChange={event => updateSlide(index, { mobileImageUrl: event.target.value })}
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={isBusy}
                    onChange={event => {
                      const file = event.target.files?.[0]
                      if (file) void upload(file, index, 'mobileImageUrl')
                    }}
                  />
                </label>
              </div>
              <div className="editor-grid">
                {(['zh', 'en'] as Locale[]).map(language => (
                  <label
                    className="field"
                    key={language}
                  >
                    {t.slideTitle} · {language.toUpperCase()}
                    <input
                      className="form-input"
                      value={slide.title[language] || ''}
                      onChange={event =>
                        updateSlide(index, { title: { ...slide.title, [language]: event.target.value } })
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="background-settings-grid">
                <label className="field">
                  {t.location}
                  <input
                    className="form-input"
                    value={slide.location}
                    onChange={event => updateSlide(index, { location: event.target.value })}
                  />
                </label>
                <label className="field">
                  {t.date}
                  <input
                    className="form-input"
                    value={slide.date}
                    onChange={event => updateSlide(index, { date: event.target.value })}
                  />
                </label>
                <label className="field">
                  {t.focusX}: {slide.focusX}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={slide.focusX}
                    onChange={event => updateSlide(index, { focusX: Number(event.target.value) })}
                  />
                </label>
                <label className="field">
                  {t.focusY}: {slide.focusY}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={slide.focusY}
                    onChange={event => updateSlide(index, { focusY: Number(event.target.value) })}
                  />
                </label>
                <label className="field">
                  {t.overlay}: {Math.round(slide.overlay * 100)}%
                  <input
                    type="range"
                    min="20"
                    max="85"
                    value={slide.overlay * 100}
                    onChange={event => updateSlide(index, { overlay: Number(event.target.value) / 100 })}
                  />
                </label>
                <label className="form-check">
                  <input
                    type="checkbox"
                    checked={slide.enabled}
                    onChange={event => updateSlide(index, { enabled: event.target.checked })}
                  />
                  {t.enabled}
                </label>
              </div>
            </div>
            <div className="background-actions">
              <button
                className="icon-button secondary-button"
                type="button"
                disabled={index === 0}
                aria-label={t.moveUp}
                title={t.moveUp}
                onClick={() => moveSlide(index, -1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                className="icon-button secondary-button"
                type="button"
                disabled={index === slides.length - 1}
                aria-label={t.moveDown}
                title={t.moveDown}
                onClick={() => moveSlide(index, 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                className="icon-button secondary-button"
                type="button"
                aria-label={t.delete}
                title={t.delete}
                onClick={() => setSlides(current => current.filter(item => item.id !== slide.id))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
