'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, ImagePlus, LogOut, Plus, Trash2 } from 'lucide-react'
import { Markdown } from './Markdown'
import { BackgroundManager } from './BackgroundManager'
import { copy, localize, type Locale, type Localized } from '@/lib/i18n'
import type { Entry, EntryInput, HeroSlide, ProfileInput, Project, ProjectInput } from '@/lib/schema'

type Tab = 'entries' | 'projects' | 'profile' | 'backgrounds' | 'media'
type Edit = { resource: 'entries' | 'projects'; value: EntryInput | ProjectInput; id?: string }
const emptyLocalized = (): Localized => ({ zh: '', en: '' })
const blankEntry = (): EntryInput => ({
  kind: 'skill',
  status: 'draft',
  slug: '',
  title: emptyLocalized(),
  summary: emptyLocalized(),
  body: emptyLocalized(),
  tags: [],
  cover: '',
  featured: false
})
const blankProject = (): ProjectInput => ({
  status: 'draft',
  slug: '',
  title: emptyLocalized(),
  summary: emptyLocalized(),
  body: emptyLocalized(),
  role: emptyLocalized(),
  outcome: emptyLocalized(),
  tags: [],
  links: [],
  cover: '',
  featured: false,
  date: ''
})
const blankProfile = (): ProfileInput => ({
  name: emptyLocalized(),
  headline: emptyLocalized(),
  bio: emptyLocalized(),
  interests: emptyLocalized(),
  experience: emptyLocalized(),
  contacts: []
})

export function AdminDashboard({
  locale,
  initialEntries,
  initialProjects,
  initialProfile,
  initialHeroSlides,
  media
}: {
  locale: Locale
  initialEntries: Entry[]
  initialProjects: Project[]
  initialProfile: ProfileInput | null
  initialHeroSlides: HeroSlide[]
  media: { id: string; url: string; name: string }[]
}) {
  const t = copy[locale]
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('entries')
  const [editing, setEditing] = useState<Edit | null>(null)
  const [profile, setProfile] = useState<ProfileInput>(initialProfile ?? blankProfile())
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [isBusy, setBusy] = useState(false)
  const [isPreview, setPreview] = useState(false)
  async function request(resource: string, value: unknown, method = 'POST') {
    const response = await fetch(`/api/admin/${resource}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value)
    })
    if (!response.ok) {
      const result = await response.json()
      throw new Error(typeof result.error === 'string' ? result.error : JSON.stringify(result.error))
    }
  }
  async function save() {
    setError('')
    setMessage('')
    setBusy(true)
    try {
      if (editing) {
        await request(editing.resource, { ...editing.value, id: editing.id })
        setEditing(null)
      } else if (tab === 'profile') await request('profile', profile)
      setMessage(locale === 'zh' ? '已保存' : 'Saved')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }
  async function remove(resource: 'entries' | 'projects', id: string) {
    if (!window.confirm(t.confirmDelete)) return
    setError('')
    try {
      const response = await fetch(`/api/admin/${resource}?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Delete failed')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Delete failed')
    }
  }
  async function upload(file: File) {
    setError('')
    setBusy(true)
    const form = new FormData()
    form.append('file', file)
    try {
      const response = await fetch('/api/admin/upload', { method: 'POST', body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || t.uploadError)
      if (editing) setEditing({ ...editing, value: { ...editing.value, cover: result.url } })
      setMessage(result.url)
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.uploadError)
    } finally {
      setBusy(false)
    }
  }
  async function logout() {
    await fetch('/api/auth', { method: 'DELETE' })
    router.push(`/${locale}/login`)
    router.refresh()
  }
  function update(field: string, value: unknown) {
    if (editing) setEditing({ ...editing, value: { ...editing.value, [field]: value } })
  }
  function updateLocalized(field: string, language: Locale, value: string) {
    if (editing) {
      const current = (editing.value as unknown as Record<string, Localized>)[field]
      update(field, { ...current, [language]: value })
    } else
      setProfile({
        ...profile,
        [field]: {
          ...profile[field as keyof Pick<ProfileInput, 'name' | 'headline' | 'bio' | 'interests' | 'experience'>],
          [language]: value
        }
      })
  }
  const value = editing?.value
  function localeField(
    field: 'title' | 'summary' | 'body' | 'role' | 'outcome' | 'name' | 'headline' | 'bio' | 'interests' | 'experience',
    language: Locale,
    multiline = false
  ) {
    const source = editing
      ? (value as unknown as Record<string, Localized>)[field]
      : profile[field as keyof Pick<ProfileInput, 'name' | 'headline' | 'bio' | 'interests' | 'experience'>]
    return (
      <label
        className="field"
        key={`${field}-${language}`}
      >
        {t[field]} · {language.toUpperCase()}
        {multiline ? (
          <textarea
            className="form-textarea"
            rows={field === 'body' ? 12 : 4}
            value={source?.[language] || ''}
            onChange={event => updateLocalized(field, language, event.target.value)}
          />
        ) : (
          <input
            className="form-input"
            value={source?.[language] || ''}
            onChange={event => updateLocalized(field, language, event.target.value)}
          />
        )}
      </label>
    )
  }
  return (
    <div className="admin-layout">
      <aside className="admin-nav">
        {(['entries', 'projects', 'profile', 'backgrounds', 'media'] as Tab[]).map(item => (
          <button
            key={item}
            className={tab === item ? 'active' : ''}
            onClick={() => {
              setTab(item)
              setEditing(null)
              setError('')
            }}
          >
            {t[item]}
          </button>
        ))}
        <button onClick={logout}>
          <LogOut
            size={14}
            style={{ display: 'inline', verticalAlign: 'middle' }}
          />{' '}
          {t.logout}
        </button>
      </aside>
      <section className="admin-panel">
        <span className="eyebrow">OWNER / STUDIO</span>
        <h1>{editing ? t.edit : t[tab]}</h1>
        {error && (
          <p
            className="error"
            role="alert"
          >
            {error}
          </p>
        )}
        {message && (
          <p
            className="notice"
            role="status"
          >
            {message}
          </p>
        )}
        {editing && value ? (
          <div>
            <div className="editor-grid">
              <div>
                <label className="field">
                  {t.slug}
                  <input
                    className="form-input"
                    value={value.slug}
                    onChange={event => update('slug', event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                  />
                </label>
                {editing.resource === 'entries' && (
                  <label className="field">
                    {t.type}
                    <select
                      className="form-select"
                      value={(value as EntryInput).kind}
                      onChange={event => update('kind', event.target.value)}
                    >
                      {(['skill', 'tool', 'exploration', 'life'] as const).map(kind => (
                        <option
                          value={kind}
                          key={kind}
                        >
                          {t[kind]}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="field">
                  {t.status}
                  <select
                    className="form-select"
                    value={value.status}
                    onChange={event => update('status', event.target.value)}
                  >
                    <option value="draft">{t.draft}</option>
                    <option value="published">{t.published}</option>
                    {editing.resource === 'entries' && <option value="private">{t.privateStatus}</option>}
                  </select>
                </label>
                <label className="field">
                  {t.tags}
                  <input
                    className="form-input"
                    value={value.tags.join(', ')}
                    onChange={event =>
                      update(
                        'tags',
                        event.target.value
                          .split(',')
                          .map(tag => tag.trim())
                          .filter(Boolean)
                      )
                    }
                  />
                </label>
                <label className="form-check">
                  <input
                    type="checkbox"
                    checked={value.featured}
                    onChange={event => update('featured', event.target.checked)}
                  />
                  {t.featured}
                </label>
                {editing.resource === 'projects' && (
                  <label className="field">
                    {t.date}
                    <input
                      className="form-input"
                      value={(value as ProjectInput).date}
                      onChange={event => update('date', event.target.value)}
                    />
                  </label>
                )}
              </div>
              <div>
                <label className="field">
                  {t.cover}
                  <input
                    className="form-input"
                    value={value.cover}
                    onChange={event => update('cover', event.target.value)}
                  />
                </label>
                <label className="field">
                  {t.upload}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={isBusy}
                    onChange={event => {
                      const file = event.target.files?.[0]
                      if (file) void upload(file)
                    }}
                  />
                </label>
                {value.cover && (
                  <img
                    src={value.cover}
                    alt=""
                    style={{ maxWidth: '100%', maxHeight: 170, objectFit: 'contain' }}
                  />
                )}
                {editing.resource === 'projects' && (
                  <label className="field">
                    {t.links}
                    <textarea
                      className="form-textarea"
                      value={(value as ProjectInput).links.join('\n')}
                      onChange={event =>
                        update(
                          'links',
                          event.target.value
                            .split('\n')
                            .map(link => link.trim())
                            .filter(Boolean)
                        )
                      }
                    />
                  </label>
                )}
              </div>
            </div>
            <div className="editor-grid">
              {(['zh', 'en'] as Locale[]).map(language => (
                <div key={language}>
                  <h2>{language === 'zh' ? '中文' : 'English'}</h2>
                  {localeField('title', language)}
                  {localeField('summary', language, true)}
                  {editing.resource === 'projects' && (
                    <>
                      {localeField('role', language, true)}
                      {localeField('outcome', language, true)}
                    </>
                  )}
                  {localeField('body', language, true)}
                </div>
              ))}
            </div>
            <div className="editor-actions">
              <button
                className="button-primary"
                disabled={isBusy}
                onClick={save}
              >
                {t.save}
              </button>
              <button
                className="secondary-button"
                onClick={() => setPreview(!isPreview)}
              >
                {t.preview}
              </button>
              <button
                className="secondary-button"
                onClick={() => setEditing(null)}
              >
                {t.cancel}
              </button>
            </div>
            {isPreview && (
              <div className="notice">
                <h2>{localize(value.title, locale).text}</h2>
                <Markdown>{localize(value.body, locale).text}</Markdown>
              </div>
            )}
          </div>
        ) : tab === 'entries' || tab === 'projects' ? (
          <>
            <button
              className="button-primary"
              onClick={() => {
                setEditing({ resource: tab, value: tab === 'entries' ? blankEntry() : blankProject() })
                setPreview(false)
                setMessage('')
              }}
            >
              <Plus size={17} />
              {tab === 'entries' ? t.newEntry : t.newProject}
            </button>
            <div style={{ marginTop: 25 }}>
              {(tab === 'entries' ? initialEntries : initialProjects).map(item => (
                <div
                  className="admin-row"
                  key={item.id}
                >
                  <div>
                    <strong>{localize(item.title, locale).text || item.slug}</strong>
                    <small>
                      {item.status} · /{item.slug}
                    </small>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      className="secondary-button"
                      onClick={() => {
                        setEditing({ resource: tab, id: item.id, value: item })
                        setPreview(false)
                      }}
                    >
                      {t.edit}
                    </button>
                    <button
                      className="secondary-button"
                      title={t.delete}
                      aria-label={t.delete}
                      onClick={() => remove(tab, item.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
              {!(tab === 'entries' ? initialEntries : initialProjects).length && <p className="notice">{t.empty}</p>}
            </div>
          </>
        ) : tab === 'profile' ? (
          <>
            <div className="editor-grid">
              {(['zh', 'en'] as Locale[]).map(language => (
                <div key={language}>
                  <h2>{language === 'zh' ? '中文' : 'English'}</h2>
                  {localeField('name', language)}
                  {localeField('headline', language)}
                  {localeField('bio', language, true)}
                  {localeField('experience', language, true)}
                  {localeField('interests', language, true)}
                </div>
              ))}
            </div>
            <label className="field">
              {t.social}
              <textarea
                className="form-textarea"
                value={profile.contacts.map(item => `${item.label} | ${item.url}`).join('\n')}
                onChange={event =>
                  setProfile({
                    ...profile,
                    contacts: event.target.value
                      .split('\n')
                      .filter(Boolean)
                      .map(line => {
                        const [label, ...rest] = line.split('|')
                        return { label: label.trim(), url: rest.join('|').trim() }
                      })
                  })
                }
              />
              <small>Label | https://example.com</small>
            </label>
            <button
              className="button-primary"
              disabled={isBusy}
              onClick={save}
            >
              {t.save}
            </button>
          </>
        ) : tab === 'backgrounds' ? (
          <BackgroundManager
            locale={locale}
            initialSlides={initialHeroSlides}
          />
        ) : (
          <>
            <label className="field">
              {t.upload}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={isBusy}
                onChange={event => {
                  const file = event.target.files?.[0]
                  if (file) void upload(file)
                }}
              />
            </label>
            <div className="entry-grid">
              {media.map(item => (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  key={item.id}
                  className="content-card"
                  style={{ minHeight: 0 }}
                >
                  <img
                    src={item.url}
                    alt={item.name}
                    style={{ width: '100%', height: 160, objectFit: 'cover' }}
                  />
                  <p>
                    {item.name} <ArrowUpRight size={14} />
                  </p>
                </a>
              ))}
            </div>
            <p className="notice">
              <ImagePlus size={17} />{' '}
              {locale === 'zh'
                ? '上传后可复制图片链接用于正文或封面。'
                : 'Copy an uploaded image URL for a cover or Markdown body.'}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
