'use client'

import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { copy, locales, type Locale } from '@/lib/i18n'
import { CONTACT_VALUE_MAX, isSafeContactValue } from '@/lib/contact'
import type { ProfileInput } from '@/lib/schema'
import { saveOwnerProfile } from './actions'

const MAX_CONTACTS = 10
const TEXT_FIELDS = [
  { key: 'name', label: 'profileName', maxLength: 80 },
  { key: 'headline', label: 'profileHeadline', maxLength: 160 }
] as const
const MARKDOWN_FIELDS = [{ key: 'bio', label: 'profileBio' }] as const
const INTRO_FIELD = { key: 'contactIntro', label: 'profileContactIntro' } as const
const LANGUAGE_LABELS = { zh: 'languageZh', en: 'languageEn' } as const

type LocalizedKey =
  (typeof TEXT_FIELDS)[number]['key'] | (typeof MARKDOWN_FIELDS)[number]['key'] | (typeof INTRO_FIELD)['key']
// Each contact gets a stable client-side key so reordering keeps focus and input state on the right row.
type ContactRow = { key: string; label: string; url: string }
type Draft = Pick<ProfileInput, LocalizedKey> & { contacts: ContactRow[] }

function rowKey() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function draftFrom(profile: ProfileInput | null): Draft {
  const empty = { zh: '', en: '' }
  return {
    name: { ...empty, ...profile?.name },
    headline: { ...empty, ...profile?.headline },
    bio: { ...empty, ...profile?.bio },
    contactIntro: { ...empty, ...profile?.contactIntro },
    contacts: (profile?.contacts ?? []).map(contact => ({ ...contact, key: rowKey() }))
  }
}

// What gets saved: trimmed text, and blank contact rows dropped so an unused "Add" does not block saving.
function toProfile(draft: Draft): ProfileInput {
  const trim = (value: { zh?: string; en?: string }, isMarkdown: boolean) =>
    Object.fromEntries(
      locales.map(language => [
        language,
        isMarkdown ? (value[language] ?? '').trimEnd() : (value[language] ?? '').trim()
      ])
    )
  return {
    name: trim(draft.name, false),
    headline: trim(draft.headline, false),
    bio: trim(draft.bio, true),
    contactIntro: trim(draft.contactIntro, true),
    contacts: draft.contacts
      .map(({ label, url }) => ({ label: label.trim(), url: url.trim() }))
      .filter(contact => contact.label || contact.url)
  }
}

export function ProfileEditor({ locale, initialProfile }: { locale: Locale; initialProfile: ProfileInput | null }) {
  const t = copy[locale]
  const [draft, setDraft] = useState(() => draftFrom(initialProfile))
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(toProfile(draftFrom(initialProfile))))
  const [isSaving, startSaving] = useTransition()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const profile = toProfile(draft)
  const isDirty = JSON.stringify(profile) !== savedSnapshot

  function setText(key: LocalizedKey, language: Locale, value: string) {
    setMessage('')
    setError('')
    setDraft(current => ({ ...current, [key]: { ...current[key], [language]: value } }))
  }

  function setContacts(update: (contacts: ContactRow[]) => ContactRow[]) {
    setMessage('')
    setError('')
    setDraft(current => ({ ...current, contacts: update(current.contacts) }))
  }

  function moveContact(index: number, offset: -1 | 1) {
    setContacts(contacts => {
      const target = index + offset
      if (target < 0 || target >= contacts.length) return contacts
      const next = [...contacts]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function save() {
    setError('')
    setMessage('')
    const snapshot = profile
    startSaving(async () => {
      const result = await saveOwnerProfile(locale, snapshot)
      if (result.error) return setError(result.error)
      setSavedSnapshot(JSON.stringify(snapshot))
      setMessage(t.profileSaved)
    })
  }

  return (
    <div className="profile-editor">
      <p className="manager-help">{t.profileHelp}</p>
      {TEXT_FIELDS.map(field => (
        <div
          className="pair-grid"
          key={field.key}
        >
          {locales.map(language => (
            <label
              className="field"
              key={language}
            >
              {t[field.label]} · {t[LANGUAGE_LABELS[language]]}
              <input
                className="form-input"
                lang={language}
                maxLength={field.maxLength}
                value={draft[field.key][language] ?? ''}
                onChange={event => setText(field.key, language, event.target.value)}
                readOnly={isSaving}
              />
            </label>
          ))}
        </div>
      ))}
      {MARKDOWN_FIELDS.map(field => (
        <div
          className="pair-grid"
          key={field.key}
        >
          {locales.map(language => (
            <label
              className="field"
              key={language}
            >
              {t[field.label]} · {t[LANGUAGE_LABELS[language]]}
              <textarea
                className="form-textarea profile-markdown"
                lang={language}
                rows={5}
                maxLength={10000}
                value={draft[field.key][language] ?? ''}
                onChange={event => setText(field.key, language, event.target.value)}
                readOnly={isSaving}
              />
            </label>
          ))}
        </div>
      ))}
      <div className="pair-grid">
        {locales.map(language => (
          <label
            className="field"
            key={language}
          >
            {t[INTRO_FIELD.label]} · {t[LANGUAGE_LABELS[language]]}
            <textarea
              className="form-textarea"
              lang={language}
              rows={5}
              maxLength={2000}
              placeholder={copy[language].contactDefaultIntro}
              value={draft.contactIntro[language] ?? ''}
              onChange={event => setText(INTRO_FIELD.key, language, event.target.value)}
              readOnly={isSaving}
              aria-describedby="profile-contact-intro-hint"
            />
          </label>
        ))}
      </div>
      <p
        id="profile-contact-intro-hint"
        className="image-upload-status profile-intro-hint"
      >
        {t.profileContactIntroHint}
      </p>
      <fieldset
        className="profile-contacts"
        disabled={isSaving}
      >
        <legend>{t.profileContacts}</legend>
        <p className="image-upload-status">{t.profileContactHint}</p>
        {!draft.contacts.length && <p className="notice">{t.profileContactEmpty}</p>}
        {draft.contacts.map((contact, index) => (
          <div
            className="profile-contact-row"
            key={contact.key}
          >
            <label className="field">
              {t.profileContactLabel}
              <input
                className="form-input"
                maxLength={40}
                placeholder="GitHub"
                value={contact.label}
                onChange={event =>
                  setContacts(contacts =>
                    contacts.map(item => (item.key === contact.key ? { ...item, label: event.target.value } : item))
                  )
                }
              />
            </label>
            <label className="field">
              {t.profileContactUrl}
              <input
                className="form-input"
                type="text"
                maxLength={CONTACT_VALUE_MAX}
                placeholder="me@example.com / github.com/me"
                aria-invalid={contact.url.trim() !== '' && !isSafeContactValue(contact.url)}
                value={contact.url}
                onChange={event =>
                  setContacts(contacts =>
                    contacts.map(item => (item.key === contact.key ? { ...item, url: event.target.value } : item))
                  )
                }
              />
            </label>
            <div className="row-actions">
              <button
                className="icon-button"
                type="button"
                disabled={index === 0}
                aria-label={t.wallMoveUp}
                title={t.wallMoveUp}
                onClick={() => moveContact(index, -1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                className="icon-button"
                type="button"
                disabled={index === draft.contacts.length - 1}
                aria-label={t.wallMoveDown}
                title={t.wallMoveDown}
                onClick={() => moveContact(index, 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label={t.wallDelete}
                title={t.wallDelete}
                onClick={() => setContacts(contacts => contacts.filter(item => item.key !== contact.key))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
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
          id="profile-contact-add-trigger"
          className="secondary-button"
          type="button"
          disabled={isSaving || draft.contacts.length >= MAX_CONTACTS}
          title={draft.contacts.length >= MAX_CONTACTS ? t.profileContactLimit : undefined}
          onClick={() => setContacts(contacts => [...contacts, { key: rowKey(), label: '', url: '' }])}
        >
          <Plus
            size={16}
            aria-hidden="true"
          />
          {t.profileContactAdd}
        </button>
        <span
          className="save-status"
          role="status"
        >
          {message || (isDirty ? t.profileUnsaved : '')}
        </span>
        <button
          id="profile-save-trigger"
          className="button-primary"
          type="button"
          disabled={isSaving || !isDirty}
          onClick={save}
        >
          {isSaving ? t.profileSaving : t.profileSave}
        </button>
      </div>
    </div>
  )
}
