import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { ObjectId } from 'mongodb'
import {
  countPendingGuestNotes,
  getEntryById,
  getExperience,
  getPhotoWall,
  getProjectById,
  getProfile,
  listOwnerEntries,
  listOwnerGuestNotes,
  listProjects
} from '@/lib/db'
import { copy, isLocale, locales, localize, type Locale } from '@/lib/i18n'
import { isMediaConfigured } from '@/lib/media'
import { defaultWallPhotos } from '@/lib/photo-wall'
import type {
  Entry,
  EntrySummary,
  ExperienceInput,
  GuestNote,
  PhotoWallInput,
  ProfileInput,
  Project
} from '@/lib/schema'
import { isWritableKind, isWriterView, sectionPath, writerPath, type WriterTarget } from '@/lib/sections'
import { isWorkWriter, isWriterConfigured } from '@/lib/work-writer-auth'
import { publish, signIn, signOut, updateDocument } from './actions'
import { DocumentManager, type DocumentFolder } from './DocumentManager'
import { DocumentWriter, type DocumentDraft } from './DocumentWriter'
import { ExperienceManager } from './ExperienceManager'
import { GuestNoteManager } from './GuestNoteManager'
import { PhotoWallManager } from './PhotoWallManager'
import { ProfileEditor } from './ProfileEditor'
import { ProjectEditor, type ProjectDraft } from './ProjectEditor'
import { ProjectManager } from './ProjectManager'
import { WriterSignIn } from './WriterSignIn'

export const metadata: Metadata = { robots: { index: false, follow: false } }

function folderNames(entries: EntrySummary[]) {
  return Array.from(new Set(entries.map(entry => entry.folder).filter(Boolean))).sort((first, second) =>
    first.localeCompare(second, 'zh-CN')
  )
}

// Named folders in alphabetical order, then unfiled documents; newest first inside each folder.
function groupByFolder(entries: EntrySummary[], locale: Locale): DocumentFolder[] {
  const format = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'Asia/Shanghai'
  })
  return [...folderNames(entries), '']
    .map(name => ({
      name,
      documents: entries
        .filter(entry => entry.folder === name)
        .map(entry => ({
          id: entry.id,
          slug: entry.slug,
          kind: entry.kind,
          status: entry.status,
          title: localize(entry.title, locale).text || entry.slug,
          languages: locales.filter(language => entry.title[language]),
          updated: entry.updatedAt ? format.format(new Date(entry.updatedAt)) : ''
        }))
    }))
    .filter(folder => folder.documents.length)
}

function draftOf(entry: Entry): DocumentDraft {
  return {
    kind: isWritableKind(entry.kind) ? entry.kind : 'work',
    title: entry.title,
    summary: entry.summary,
    body: entry.body,
    folder: entry.folder,
    cover: entry.cover
  }
}

function projectDraftOf(project: Project | null): ProjectDraft {
  return {
    status: project?.status ?? 'published',
    title: project?.title ?? {},
    summary: project?.summary ?? {},
    body: project?.body ?? {},
    role: project?.role ?? {},
    outcome: project?.outcome ?? {},
    cover: project?.cover ?? '',
    tags: project?.tags ?? [],
    links: project?.links ?? [],
    date: project?.date ?? ''
  }
}

const OBJECT_ID = /^[0-9a-f]{24}$/

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ kind?: string | string[]; view?: string | string[]; id?: string | string[] }>
}
export default async function WriteDocument({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  const { kind: requestedKind, view, id: requestedId } = await searchParams
  const kind = isWritableKind(requestedKind) ? requestedKind : 'work'
  const target: WriterTarget = isWriterView(view) ? view : kind
  const editId = target === 'documents' && typeof requestedId === 'string' ? requestedId : ''
  // A project id that does not exist yet opens an empty editor; the first save creates it with that id.
  const projectId =
    target === 'projects' && typeof requestedId === 'string' && OBJECT_ID.test(requestedId) ? requestedId : ''
  const configured = isWriterConfigured()
  const isSignedIn = configured && (await isWorkWriter())
  const canUploadImages = isMediaConfigured()

  let photoWall: PhotoWallInput | null = null
  let guestNotes: GuestNote[] | null = null
  let pendingNotes = 0
  let ownerEntries: EntrySummary[] | null = null
  let editing: Entry | null | undefined
  let profile: ProfileInput | null | undefined
  let experience: ExperienceInput | null = null
  let projects: Project[] | null = null
  let project: Project | null | undefined
  if (isSignedIn) {
    if (target === 'wall') photoWall = await getPhotoWall().catch(() => null)
    if (target === 'notes') guestNotes = await listOwnerGuestNotes().catch(() => null)
    pendingNotes = await countPendingGuestNotes().catch(() => 0)
    // The writer also needs the list, to offer existing folder names.
    if (target === 'documents' || isWritableKind(target)) ownerEntries = await listOwnerEntries().catch(() => null)
    if (editId) editing = await getEntryById(editId).catch(() => undefined)
    if (target === 'profile') profile = await getProfile().catch(() => undefined)
    if (target === 'experience') experience = await getExperience().catch(() => null)
    if (target === 'projects' && !projectId) projects = await listProjects(true).catch(() => null)
    if (projectId) project = await getProjectById(projectId).catch(() => undefined)
  }

  const tabs: { target: WriterTarget; label: string }[] = [
    { target: kind, label: t.writeDocument },
    { target: 'documents', label: t.documentManager },
    { target: 'experience', label: t.experienceManager },
    { target: 'projects', label: t.projectManager },
    { target: 'wall', label: t.wallManager },
    { target: 'notes', label: pendingNotes ? `${t.noteManager}（${pendingNotes}）` : t.noteManager },
    { target: 'profile', label: t.profileManager }
  ]
  const isWide =
    ['wall', 'notes', 'profile', 'experience', 'projects'].includes(target) || (target === 'documents' && !editId)
  const title =
    target === 'documents'
      ? editId
        ? t.documentEdit
        : t.documentManager
      : target === 'experience'
        ? t.experienceManager
        : target === 'projects'
          ? projectId
            ? project
              ? t.projectEdit
              : t.projectNew
            : t.projectManager
          : target === 'wall'
            ? t.wallManager
            : target === 'notes'
              ? t.noteManager
              : target === 'profile'
                ? t.profileManager
                : t.writeDocument

  return (
    <section className={isWide ? 'work-writer is-wide' : 'work-writer'}>
      {isWritableKind(target) ? (
        <Link
          className="text-link"
          href={`/${locale}/${sectionPath(kind)}`}
        >
          <ArrowLeft
            size={15}
            aria-hidden="true"
          />
          {t.documentsTitle}
        </Link>
      ) : (
        <Link
          className="text-link"
          href={editId ? writerPath(locale, 'documents') : projectId ? writerPath(locale, 'projects') : `/${locale}`}
        >
          <ArrowLeft
            size={15}
            aria-hidden="true"
          />
          {editId ? t.documentBackToList : projectId ? t.projectBack : t.home}
        </Link>
      )}
      <div className="work-writer-heading">
        <h1 className="page-title">{title}</h1>
        {isSignedIn && (
          <form action={signOut.bind(null, locale, target)}>
            <button
              className="secondary-button"
              type="submit"
            >
              {t.writerSignOut}
            </button>
          </form>
        )}
      </div>
      {isSignedIn && (
        <nav
          className="section-picker-options writer-tabs"
          aria-label={t.writerTools}
        >
          {tabs.map(tab => (
            <Link
              key={tab.target}
              id={`writer-${isWritableKind(tab.target) ? 'document' : tab.target}-tab`}
              href={writerPath(locale, tab.target)}
              aria-current={
                tab.target === target || (isWritableKind(tab.target) && isWritableKind(target)) ? 'page' : undefined
              }
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      )}
      {!configured && <p className="notice">{t.writerUnavailable}</p>}
      {configured && !isSignedIn && (
        <WriterSignIn
          locale={locale}
          action={signIn.bind(null, locale, target)}
        />
      )}
      {isSignedIn && isWritableKind(target) && (
        <DocumentWriter
          key={kind}
          locale={locale}
          mode="create"
          initial={{ kind, title: {}, summary: {}, body: {}, folder: '', cover: '' }}
          folders={folderNames(ownerEntries ?? [])}
          canUploadImages={canUploadImages}
          action={publish.bind(null, locale, new ObjectId().toHexString())}
        />
      )}
      {isSignedIn && target === 'documents' && !editId && !ownerEntries && <p className="notice">{t.loadError}</p>}
      {isSignedIn && target === 'documents' && !editId && ownerEntries && (
        <DocumentManager
          locale={locale}
          folders={groupByFolder(ownerEntries, locale)}
        />
      )}
      {isSignedIn && editId && editing === undefined && <p className="notice">{t.loadError}</p>}
      {isSignedIn && editId && editing === null && <p className="notice">{t.documentMissing}</p>}
      {isSignedIn && editId && editing && (
        <DocumentWriter
          key={editing.id}
          locale={locale}
          mode="edit"
          initial={draftOf(editing)}
          folders={folderNames(ownerEntries ?? [])}
          canUploadImages={canUploadImages}
          backHref={writerPath(locale, 'documents')}
          viewHref={editing.status === 'published' ? `/${locale}/journal/${editing.slug}` : undefined}
          action={updateDocument.bind(null, locale, editing.id)}
        />
      )}
      {isSignedIn && target === 'experience' && !experience && <p className="notice">{t.loadError}</p>}
      {isSignedIn && target === 'experience' && experience && (
        <ExperienceManager
          locale={locale}
          initial={experience}
          canUploadImages={canUploadImages}
        />
      )}
      {isSignedIn && target === 'projects' && !projectId && !projects && <p className="notice">{t.loadError}</p>}
      {isSignedIn && target === 'projects' && !projectId && projects && (
        <ProjectManager
          locale={locale}
          newId={new ObjectId().toHexString()}
          projects={projects.map(item => ({
            id: item.id,
            title: localize(item.title, locale).text || item.slug,
            status: item.status,
            date: item.date
          }))}
        />
      )}
      {isSignedIn && projectId && project === undefined && <p className="notice">{t.loadError}</p>}
      {isSignedIn && projectId && project !== undefined && (
        <ProjectEditor
          // Keyed by id only: saving refreshes this page, and the editor should keep its state and message.
          key={projectId}
          locale={locale}
          projectId={projectId}
          isNew={!project}
          initial={projectDraftOf(project)}
          canUploadImages={canUploadImages}
        />
      )}
      {isSignedIn && target === 'wall' && !photoWall && <p className="notice">{t.loadError}</p>}
      {isSignedIn && target === 'wall' && photoWall && (
        <PhotoWallManager
          locale={locale}
          initialWall={photoWall}
          defaults={defaultWallPhotos()}
          canUploadImages={canUploadImages}
        />
      )}
      {isSignedIn && target === 'notes' && !guestNotes && <p className="notice">{t.loadError}</p>}
      {isSignedIn && target === 'notes' && guestNotes && (
        <GuestNoteManager
          locale={locale}
          notes={guestNotes}
        />
      )}
      {isSignedIn && target === 'profile' && profile === undefined && <p className="notice">{t.loadError}</p>}
      {isSignedIn && target === 'profile' && profile !== undefined && (
        <ProfileEditor
          locale={locale}
          initialProfile={profile}
        />
      )}
    </section>
  )
}
