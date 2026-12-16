'use client'

import { useRef, useState, useTransition } from 'react'
import { ImagePlus, Plus, Trash2 } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'
import { prepareImage, uploadImage } from '@/lib/image-upload'
import { MAX_EXPERIENCE, type ExperienceInput, type ExperienceItem } from '@/lib/schema'
import { createUploadTarget, saveOwnerExperience } from './actions'

const LANGUAGES = [
  ['zh', 'languageZh'],
  ['en', 'languageEn']
] as const

function itemId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function thisMonth() {
  const now = new Date(Date.now() + 8 * 60 * 60 * 1000)
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
}

function blankItem(): ExperienceItem {
  return {
    id: itemId(),
    org: { zh: '', en: '' },
    role: { zh: '', en: '' },
    logo: '',
    start: thisMonth(),
    end: '',
    description: { zh: '', en: '' },
    link: '',
    enabled: true
  }
}

// Trimmed copy for saving and for the unsaved-changes check.
function clean(value: ExperienceInput): ExperienceInput {
  const text = (field: { zh?: string; en?: string }) => ({ zh: field.zh?.trim() ?? '', en: field.en?.trim() ?? '' })
  return {
    items: value.items.map(item => ({
      ...item,
      org: text(item.org),
      role: text(item.role),
      description: text(item.description),
      logo: item.logo.trim(),
      link: item.link.trim()
    })),
    more: { enabled: value.more.enabled, description: text(value.more.description) }
  }
}

export function ExperienceManager({
  locale,
  initial,
  canUploadImages
}: {
  locale: Locale
  initial: ExperienceInput
  canUploadImages: boolean
}) {
  const t = copy[locale]
  const [value, setValue] = useState(initial)
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(clean(initial)))
  const [isSaving, startSaving] = useTransition()
  const [uploadingId, setUploadingId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const targetRef = useRef('')
  const isDirty = JSON.stringify(clean(value)) !== savedSnapshot
  const isBusy = isSaving || uploadingId !== ''

  function update(id: string, patch: Partial<ExperienceItem>) {
    setMessage('')
    setError('')
    setValue(current => ({
      ...current,
      items: current.items.map(item => (item.id === id ? { ...item, ...patch } : item))
    }))
  }

  async function uploadLogo(file: File | undefined) {
    const id = targetRef.current
    targetRef.current = ''
    if (!file || !id) return
    setUploadingId(id)
    try {
      const prepared = await prepareImage(file)
      if (prepared === 'type') return setError(t.imageTypeError)
      if (prepared === 'size') return setError(t.imageTooLarge)
      const signed = await createUploadTarget(locale, 'experience')
      if ('error' in signed) return setError(signed.error)
      update(id, { logo: await uploadImage(signed.target, prepared) })
    } catch {
      setError(t.imageUploadError)
    } finally {
      setUploadingId('')
    }
  }

  function save() {
    setError('')
    setMessage('')
    const snapshot = clean(value)
    startSaving(async () => {
      const result = await saveOwnerExperience(locale, snapshot)
      if (result.error) return setError(result.error)
      setValue(snapshot)
      setSavedSnapshot(JSON.stringify(snapshot))
      setMessage(t.experienceSaved)
    })
  }

  return (
    <div className="experience-manager">
      <p className="manager-help">{t.experienceManagerHelp}</p>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void uploadLogo(file)
        }}
      />
      {!value.items.length && <p className="notice">{t.experienceEmpty}</p>}
      <ol className="wall-editor-list">
        {value.items.map((item, index) => (
          <li
            key={item.id}
            className="experience-editor"
          >
            <div className="experience-editor-logo">
              {item.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.logo}
                  alt=""
                />
              ) : (
                <span aria-hidden="true">{Array.from(item.org.zh || item.org.en || '·')[0]}</span>
              )}
            </div>
            <div className="wall-editor-fields">
              {(['org', 'role'] as const).map(field => (
                <div
                  className="pair-grid"
                  key={field}
                >
                  {LANGUAGES.map(([language, label]) => (
                    <label
                      className="field"
                      key={language}
                    >
                      {field === 'org' ? t.experienceOrg : t.experienceRole}，{t[label]}
                      <input
                        className="form-input"
                        lang={language}
                        maxLength={80}
                        value={item[field][language] ?? ''}
                        onChange={event =>
                          update(item.id, { [field]: { ...item[field], [language]: event.target.value } })
                        }
                        readOnly={isSaving}
                      />
                    </label>
                  ))}
                </div>
              ))}
              <div className="experience-dates">
                <label className="field">
                  {t.experienceStart}
                  <input
                    className="form-input"
                    type="month"
                    value={item.start}
                    onChange={event => update(item.id, { start: event.target.value })}
                    readOnly={isSaving}
                  />
                </label>
                <label className="field">
                  {t.experienceEnd}
                  <input
                    className="form-input"
                    type="month"
                    value={item.end}
                    disabled={!item.end}
                    onChange={event => update(item.id, { end: event.target.value })}
                    readOnly={isSaving}
                  />
                </label>
                <label className="field check-field">
                  <input
                    type="checkbox"
                    checked={!item.end}
                    onChange={event => update(item.id, { end: event.target.checked ? '' : item.start })}
                    disabled={isSaving}
                  />
                  <span>{t.experienceOngoing}</span>
                </label>
              </div>
              <div className="field">
                <span>{t.experienceLogo}</span>
                <div className="image-url-input">
                  <input
                    className="form-input"
                    type="url"
                    inputMode="url"
                    placeholder="https://"
                    aria-label={`${t.experienceLogo}，${t.wallImageUrl}`}
                    value={item.logo}
                    onChange={event => update(item.id, { logo: event.target.value })}
                    readOnly={isSaving}
                  />
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setError('')
                      if (!canUploadImages) return setError(t.imageUnavailable)
                      targetRef.current = item.id
                      fileRef.current?.click()
                    }}
                  >
                    <ImagePlus
                      size={15}
                      aria-hidden="true"
                    />
                    {uploadingId === item.id ? t.imageUploading : t.experienceLogoUpload}
                  </button>
                </div>
              </div>
              <div className="pair-grid">
                {LANGUAGES.map(([language, label]) => (
                  <label
                    className="field"
                    key={language}
                  >
                    {t.experienceDescription}，{t[label]}
                    <textarea
                      className="form-textarea"
                      lang={language}
                      rows={4}
                      maxLength={3000}
                      value={item.description[language] ?? ''}
                      onChange={event =>
                        update(item.id, { description: { ...item.description, [language]: event.target.value } })
                      }
                      readOnly={isSaving}
                    />
                  </label>
                ))}
              </div>
              <div className="experience-dates">
                <label className="field">
                  {t.experienceLink}
                  <input
                    className="form-input"
                    type="url"
                    inputMode="url"
                    placeholder="https://"
                    value={item.link}
                    onChange={event => update(item.id, { link: event.target.value })}
                    readOnly={isSaving}
                  />
                </label>
                <label className="field check-field">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={event => update(item.id, { enabled: event.target.checked })}
                    disabled={isSaving}
                  />
                  <span>{t.experienceEnabled}</span>
                </label>
              </div>
            </div>
            <div className="row-actions">
              <button
                className="icon-button"
                type="button"
                disabled={isBusy}
                aria-label={`${t.wallDelete} ${index + 1}`}
                title={t.wallDelete}
                onClick={() => {
                  setMessage('')
                  setValue(current => ({ ...current, items: current.items.filter(entry => entry.id !== item.id) }))
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <fieldset className="profile-contacts experience-more">
        <legend>{t.experienceMore}</legend>
        <label className="field check-field">
          <input
            type="checkbox"
            checked={value.more.enabled}
            onChange={event => {
              setMessage('')
              setValue(current => ({ ...current, more: { ...current.more, enabled: event.target.checked } }))
            }}
            disabled={isSaving}
          />
          <span>{t.experienceMoreEnable}</span>
        </label>
        {value.more.enabled && (
          <div className="pair-grid">
            {LANGUAGES.map(([language, label]) => (
              <label
                className="field"
                key={language}
              >
                {t.experienceMoreDescription}，{t[label]}
                <textarea
                  className="form-textarea"
                  lang={language}
                  rows={3}
                  maxLength={3000}
                  value={value.more.description[language] ?? ''}
                  onChange={event => {
                    setMessage('')
                    setValue(current => ({
                      ...current,
                      more: {
                        ...current.more,
                        description: { ...current.more.description, [language]: event.target.value }
                      }
                    }))
                  }}
                  readOnly={isSaving}
                />
              </label>
            ))}
          </div>
        )}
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
        <button
          id="experience-add-trigger"
          className="secondary-button"
          type="button"
          disabled={isBusy || value.items.length >= MAX_EXPERIENCE}
          title={value.items.length >= MAX_EXPERIENCE ? t.experienceLimit : undefined}
          onClick={() => {
            setMessage('')
            setValue(current => ({ ...current, items: [...current.items, blankItem()] }))
          }}
        >
          <Plus
            size={16}
            aria-hidden="true"
          />
          {t.experienceAdd}
        </button>
        <span
          className="save-status"
          role="status"
        >
          {message || (isDirty ? t.experienceUnsaved : '')}
        </span>
        <button
          id="experience-save-trigger"
          className="button-primary"
          type="button"
          disabled={isBusy || !isDirty}
          onClick={save}
        >
          {isSaving ? t.experienceSaving : t.experienceSave}
        </button>
      </div>
    </div>
  )
}
