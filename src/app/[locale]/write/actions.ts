'use server'

import { MongoServerError, ObjectId } from 'mongodb'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  deleteRecord,
  getEntryById,
  getProjectById,
  insertEntry,
  insertProject,
  nextProjectOrder,
  reorderProjects,
  saveExperience,
  saveProject,
  savePhotoWall,
  saveProfile,
  setEntryStatus,
  setProjectStatus,
  setGuestNoteStatus,
  updateEntryContent
} from '../../../lib/db'
import { readDocumentForm } from '../../../lib/document-form'
import { copy, isLocale, type Locale } from '../../../lib/i18n'
import { signUpload, type UploadTarget } from '../../../lib/media'
import {
  entrySchema,
  experienceSchema,
  photoWallSchema,
  profileSchema,
  projectSchema,
  type EntryInput
} from '../../../lib/schema'
import { isUploadFolder, isWriterTarget, writerPath, type UploadFolder, type WriterTarget } from '../../../lib/sections'
import { isWorkWriter, signInWorkWriter, signOutWorkWriter } from '../../../lib/work-writer-auth'

type FormState = { error?: string }
type SaveState = { ok?: true; error?: string }

const OBJECT_ID = /^[0-9a-f]{24}$/

function text(locale: Locale) {
  return copy[isLocale(locale) ? locale : 'zh']
}

// Every page reads entries or the profile, and the layout shows the owner's name, so refresh them all.
function refreshPublicPages() {
  revalidatePath('/', 'layout')
}

export async function signIn(
  locale: Locale,
  target: WriterTarget,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  if (!isLocale(locale) || !isWriterTarget(target)) return {}
  const t = copy[locale]
  const email = formData.get('email')
  const password = formData.get('password')
  if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length > 1024)
    return { error: t.writerCredentialsError }

  try {
    const result = await signInWorkWriter(email, password)
    if (result === 'credentials') return { error: t.writerCredentialsError }
    if (result === 'rateLimited') return { error: t.writerRateLimited }
    if (result === 'unavailable') return { error: t.writerUnavailable }
  } catch {
    return { error: t.writerUnavailable }
  }
  redirect(writerPath(locale, target))
}

export async function signOut(locale: Locale, target: WriterTarget) {
  if (!isLocale(locale) || !isWriterTarget(target)) return
  await signOutWorkWriter()
  redirect(writerPath(locale, target))
}

export async function createUploadTarget(
  locale: Locale,
  folder: UploadFolder
): Promise<{ target: UploadTarget } | { error: string }> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!isUploadFolder(folder)) return { error: t.imageUploadError }
  const target = signUpload(folder)
  return target ? { target } : { error: t.imageUnavailable }
}

// Replaces the whole wall. The client sends every photo in display order, so reordering and deleting are one save.
export async function savePhotoWallSettings(locale: Locale, wall: unknown): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }

  const parsed = photoWallSchema.safeParse(wall)
  if (!parsed.success || new Set(parsed.data.photos.map(photo => photo.id)).size !== parsed.data.photos.length)
    return { error: t.wallInvalid }

  try {
    await savePhotoWall(parsed.data)
  } catch {
    return { error: t.wallSaveError }
  }
  refreshPublicPages()
  return { ok: true }
}

type DocumentContent = Pick<EntryInput, 'kind' | 'title' | 'summary' | 'body' | 'folder' | 'cover'>

function sameContent(existing: DocumentContent, next: DocumentContent) {
  const pick = ({ kind, title, summary, body, folder, cover }: DocumentContent) =>
    JSON.stringify([kind, title, summary, body, folder, cover])
  return pick(existing) === pick(next)
}

export async function publish(
  locale: Locale,
  documentId: string,
  _state: FormState,
  formData: FormData
): Promise<FormState> {
  if (!isLocale(locale)) return {}
  const t = copy[locale]
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }

  const fields = readDocumentForm(formData)
  if (!OBJECT_ID.test(documentId) || !fields) return { error: t.documentInvalid }

  const slug = `${fields.kind}-${documentId}`
  const parsed = entrySchema.safeParse({ ...fields, status: 'published', slug, tags: [] })
  if (!parsed.success) return { error: t.documentInvalid }

  try {
    await insertEntry(parsed.data, new ObjectId(documentId))
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000) return { error: t.documentPublishError }
    // A retried submission of the same form: open the stored copy instead of failing.
    const existing = await getEntryById(documentId).catch(() => null)
    if (!existing || existing.slug !== slug || !sameContent(existing, parsed.data))
      return { error: t.documentPublishError }
  }
  refreshPublicPages()
  redirect(`/${locale}/journal/${slug}`)
}

// Edits keep the slug, status, tags and creation date, so public links stay valid.
export async function updateDocument(
  locale: Locale,
  documentId: string,
  _state: SaveState,
  formData: FormData
): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }

  const fields = readDocumentForm(formData)
  if (!OBJECT_ID.test(documentId) || !fields) return { error: t.documentInvalid }

  let existing
  try {
    existing = await getEntryById(documentId)
  } catch {
    return { error: t.documentSaveError }
  }
  if (!existing) return { error: t.documentMissing }

  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...stored } = existing
  void [_id, _createdAt, _updatedAt]
  const parsed = entrySchema.safeParse({ ...stored, ...fields })
  if (!parsed.success) return { error: t.documentInvalid }

  try {
    const { kind, title, summary, body, folder, cover } = parsed.data
    if (!(await updateEntryContent(documentId, { kind, title, summary, body, folder, cover })))
      return { error: t.documentMissing }
  } catch {
    return { error: t.documentSaveError }
  }
  refreshPublicPages()
  return { ok: true }
}

// "Unpublish" moves a document to draft, which public queries never return; publishing again restores it.
export async function setDocumentStatus(
  locale: Locale,
  documentId: string,
  status: 'published' | 'draft'
): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!OBJECT_ID.test(documentId) || (status !== 'published' && status !== 'draft'))
    return { error: t.documentActionError }

  try {
    if (!(await setEntryStatus(documentId, status))) return { error: t.documentMissing }
  } catch {
    return { error: t.documentActionError }
  }
  refreshPublicPages()
  return { ok: true }
}

export async function deleteDocument(locale: Locale, documentId: string): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!OBJECT_ID.test(documentId)) return { error: t.documentActionError }

  try {
    if (!(await deleteRecord('entries', documentId))) return { error: t.documentMissing }
  } catch {
    return { error: t.documentActionError }
  }
  refreshPublicPages()
  return { ok: true }
}

// Approving puts a visitor note on the public wall; "pending" takes it back down without deleting it.
export async function setGuestNoteState(
  locale: Locale,
  noteId: string,
  status: 'approved' | 'pending'
): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!OBJECT_ID.test(noteId) || (status !== 'approved' && status !== 'pending'))
    return { error: t.documentActionError }

  try {
    if (!(await setGuestNoteStatus(noteId, status))) return { error: t.noteMissing }
  } catch {
    return { error: t.documentActionError }
  }
  refreshPublicPages()
  return { ok: true }
}

export async function deleteGuestNote(locale: Locale, noteId: string): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!OBJECT_ID.test(noteId)) return { error: t.documentActionError }

  try {
    if (!(await deleteRecord('guest_notes', noteId))) return { error: t.noteMissing }
  } catch {
    return { error: t.documentActionError }
  }
  refreshPublicPages()
  return { ok: true }
}

export async function saveOwnerProfile(locale: Locale, profile: unknown): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }

  const parsed = profileSchema.safeParse(profile)
  if (!parsed.success) return { error: t.profileInvalid }

  try {
    await saveProfile(parsed.data)
  } catch {
    return { error: t.profileSaveError }
  }
  refreshPublicPages()
  return { ok: true }
}

// Replaces the whole timeline. Items are sorted by date on the homepage, so their order here does not matter.
export async function saveOwnerExperience(locale: Locale, value: unknown): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }

  const parsed = experienceSchema.safeParse(value)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue?.path.find(part => part === 'org' || part === 'role' || part === 'end' || part === 'start')
    const message =
      issue?.message === 'range'
        ? t.experienceRangeError
        : field === 'org'
          ? t.experienceOrgError
          : field === 'role'
            ? t.experienceRoleError
            : field === 'start' || field === 'end'
              ? t.experienceDateError
              : t.experienceInvalid
    return { error: message }
  }
  if (new Set(parsed.data.items.map(item => item.id)).size !== parsed.data.items.length)
    return { error: t.experienceInvalid }

  try {
    await saveExperience(parsed.data)
  } catch {
    return { error: t.experienceSaveError }
  }
  refreshPublicPages()
  return { ok: true }
}

// Creates the project on first save and updates it afterwards. The slug and carousel position are kept.
export async function saveOwnerProject(locale: Locale, projectId: string, value: unknown): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!OBJECT_ID.test(projectId) || typeof value !== 'object' || value === null) return { error: t.projectInvalid }

  let existing
  try {
    existing = await getProjectById(projectId)
  } catch {
    return { error: t.projectSaveError }
  }
  const parsed = projectSchema.safeParse({
    ...value,
    slug: existing?.slug ?? `project-${projectId}`,
    order: existing?.order ?? 0
  })
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0]
    return {
      error:
        field === 'links'
          ? t.projectLinkError
          : field === 'cover'
            ? t.projectCoverError
            : field === 'title'
              ? t.projectTitleError
              : t.projectInvalid
    }
  }

  try {
    if (existing) await saveProject(parsed.data, projectId)
    else await insertProject({ ...parsed.data, order: await nextProjectOrder() }, new ObjectId(projectId))
  } catch {
    return { error: t.projectSaveError }
  }
  refreshPublicPages()
  return { ok: true }
}

export async function setOwnerProjectStatus(
  locale: Locale,
  projectId: string,
  status: 'published' | 'draft'
): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!OBJECT_ID.test(projectId) || (status !== 'published' && status !== 'draft'))
    return { error: t.documentActionError }
  try {
    if (!(await setProjectStatus(projectId, status))) return { error: t.projectMissing }
  } catch {
    return { error: t.documentActionError }
  }
  refreshPublicPages()
  return { ok: true }
}

export async function deleteOwnerProject(locale: Locale, projectId: string): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (!OBJECT_ID.test(projectId)) return { error: t.documentActionError }
  try {
    if (!(await deleteRecord('projects', projectId))) return { error: t.projectMissing }
  } catch {
    return { error: t.documentActionError }
  }
  refreshPublicPages()
  return { ok: true }
}

export async function reorderOwnerProjects(locale: Locale, projectIds: unknown): Promise<SaveState> {
  const t = text(locale)
  if (!(await isWorkWriter())) return { error: t.writerSessionExpired }
  if (
    !Array.isArray(projectIds) ||
    projectIds.length > 200 ||
    !projectIds.every(value => typeof value === 'string' && OBJECT_ID.test(value)) ||
    new Set(projectIds).size !== projectIds.length
  )
    return { error: t.documentActionError }
  try {
    await reorderProjects(projectIds)
  } catch {
    return { error: t.documentActionError }
  }
  refreshPublicPages()
  return { ok: true }
}
