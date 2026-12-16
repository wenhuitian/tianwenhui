import { MongoClient, ObjectId, type Collection, type Document } from 'mongodb'
import {
  experienceSchema,
  photoWallSchema,
  type Entry,
  type EntryInput,
  type EntrySummary,
  type ExperienceInput,
  type GuestNote,
  type GuestNoteInput,
  type PhotoWallInput,
  type ProfileInput,
  type Project,
  type ProjectInput
} from './schema'

let clientPromise: Promise<MongoClient> | undefined
function dbName() {
  return process.env.MONGODB_DB || 'personal_archive'
}
export async function database() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured')
  clientPromise ??= new MongoClient(process.env.MONGODB_URI).connect().catch(error => {
    clientPromise = undefined
    throw error
  })
  return (await clientPromise).db(dbName())
}
async function collection(name: string): Promise<Collection<Document>> {
  return (await database()).collection(name)
}
function serialize<T>(record: Document): T {
  const { _id, ...rest } = record
  return {
    ...rest,
    id: _id.toString(),
    createdAt: rest.createdAt?.toISOString?.() ?? '',
    updatedAt: rest.updatedAt?.toISOString?.() ?? ''
  } as T
}
function id(value: string) {
  return ObjectId.isValid(value) && new ObjectId(value).toString() === value ? new ObjectId(value) : null
}

export async function ensureIndexes() {
  const db = await database()
  await Promise.all([
    db
      .collection('entries')
      .createIndexes([
        { key: { slug: 1 }, unique: true },
        { key: { status: 1, updatedAt: -1 } },
        { key: { status: 1, kind: 1, tags: 1 } }
      ]),
    db
      .collection('projects')
      .createIndexes([{ key: { slug: 1 }, unique: true }, { key: { status: 1, order: 1, updatedAt: -1 } }])
  ])
}
export function entryVisibilityFilter(options: { privateOnly?: boolean; all?: boolean }): Document {
  return options.all ? {} : { status: options.privateOnly ? 'private' : 'published' }
}
export async function listEntries(
  options: { privateOnly?: boolean; all?: boolean; kind?: string; tag?: string; query?: string; limit?: number } = {}
): Promise<Entry[]> {
  const filter: Document = entryVisibilityFilter(options)
  if (options.kind && ['work', 'skill', 'tool', 'exploration', 'life'].includes(options.kind))
    filter.kind = options.kind
  if (options.tag) filter.tags = options.tag
  if (options.query) {
    const term = options.query.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.$or = ['title.zh', 'title.en', 'summary.zh', 'summary.en', 'body.zh', 'body.en', 'tags'].map(field => ({
      [field]: { $regex: term, $options: 'i' }
    }))
  }
  const rows = await (
    await collection('entries')
  )
    .find(filter)
    .sort({ updatedAt: -1 })
    .limit(Math.min(options.limit ?? 100, 100))
    .toArray()
  return rows.map(row => serialize<Entry>(row))
}
export async function getEntry(slug: string, isOwner = false): Promise<Entry | null> {
  const row = await (await collection('entries')).findOne({ slug, ...(!isOwner ? { status: 'published' } : {}) })
  return row ? serialize<Entry>(row) : null
}
// Owner list at /write: every status, newest first, without bodies (they can be 60 KB each).
export async function listOwnerEntries(): Promise<EntrySummary[]> {
  const rows = await (
    await collection('entries')
  )
    .find({}, { projection: { body: 0 } })
    .sort({ updatedAt: -1 })
    .limit(500)
    .toArray()
  return rows.map(row => withFolder(serialize<EntrySummary>(row)))
}
// Entries written before folders existed have no folder field.
function withFolder<T extends { folder?: string }>(entry: T): T & { folder: string } {
  return { ...entry, folder: entry.folder ?? '' }
}
export async function getEntryById(recordId: string): Promise<Entry | null> {
  const objectId = id(recordId)
  if (!objectId) return null
  const row = await (await collection('entries')).findOne({ _id: objectId })
  return row ? withFolder(serialize<Entry>(row)) : null
}
export async function updateEntryContent(
  recordId: string,
  value: Pick<EntryInput, 'kind' | 'title' | 'summary' | 'body' | 'folder' | 'cover'>
) {
  const objectId = id(recordId)
  if (!objectId) return false
  return (
    (await (await collection('entries')).updateOne({ _id: objectId }, { $set: { ...value, updatedAt: new Date() } }))
      .matchedCount > 0
  )
}
// Leaves updatedAt alone so unpublishing and publishing again keeps the document's place in public lists.
export async function setEntryStatus(recordId: string, status: EntryInput['status']) {
  const objectId = id(recordId)
  if (!objectId) return false
  return (await (await collection('entries')).updateOne({ _id: objectId }, { $set: { status } })).matchedCount > 0
}
export async function listProjects(isOwner = false): Promise<Project[]> {
  const rows = await (
    await collection('projects')
  )
    .find(isOwner ? {} : { status: 'published' })
    .sort({ order: 1, updatedAt: -1 })
    .limit(100)
    .toArray()
  return rows.map(row => serialize<Project>(row))
}
export async function getProject(slug: string, isOwner = false): Promise<Project | null> {
  const row = await (await collection('projects')).findOne({ slug, ...(!isOwner ? { status: 'published' } : {}) })
  return row ? serialize<Project>(row) : null
}
export async function getProfile(): Promise<ProfileInput | null> {
  const row = await (await collection('settings')).findOne({ key: 'profile' })
  if (!row) return null
  const { _id, key, ...profile } = row
  void _id
  void key
  return profile as ProfileInput
}
export async function saveProfile(profile: ProfileInput) {
  await (
    await collection('settings')
  ).updateOne({ key: 'profile' }, { $set: { ...profile, key: 'profile' } }, { upsert: true })
}
// Until the owner saves the wall, it has no photos of its own and shows only the built-in ones.
export async function getPhotoWall(): Promise<PhotoWallInput> {
  const row = await (await collection('settings')).findOne({ key: 'photo-wall' })
  const parsed = photoWallSchema.safeParse({ photos: row?.photos ?? [], fillWithDefaults: row?.fillWithDefaults })
  return parsed.success ? parsed.data : { photos: [], fillWithDefaults: true }
}
export async function savePhotoWall(wall: PhotoWallInput) {
  await (
    await collection('settings')
  ).updateOne({ key: 'photo-wall' }, { $set: { key: 'photo-wall', ...wall, updatedAt: new Date() } }, { upsert: true })
}
export async function countPublishedEntries(): Promise<Partial<Record<Entry['kind'], number>>> {
  const rows = await (
    await collection('entries')
  )
    .aggregate<{ _id: Entry['kind']; count: number }>([
      { $match: { status: 'published' } },
      { $group: { _id: '$kind', count: { $sum: 1 } } }
    ])
    .toArray()
  return Object.fromEntries(rows.map(row => [row._id, row.count]))
}
export async function saveEntry(value: EntryInput, recordId?: string) {
  if (recordId) {
    const objectId = id(recordId)
    if (!objectId) return false
    const rows = await collection('entries')
    const now = new Date()
    return (await rows.updateOne({ _id: objectId }, { $set: { ...value, updatedAt: now } })).matchedCount > 0
  }
  await insertEntry(value)
  return true
}
export async function insertEntry(value: EntryInput, recordId = new ObjectId()) {
  const now = new Date()
  await (await collection('entries')).insertOne({ ...value, _id: recordId, createdAt: now, updatedAt: now })
}
export async function getProjectById(recordId: string): Promise<Project | null> {
  const objectId = id(recordId)
  if (!objectId) return null
  const row = await (await collection('projects')).findOne({ _id: objectId })
  return row ? serialize<Project>({ order: 0, ...row }) : null
}
export async function countPublishedProjects() {
  return (await collection('projects')).countDocuments({ status: 'published' })
}
// New projects go to the end of the carousel.
export async function nextProjectOrder() {
  const [last] = await (
    await collection('projects')
  )
    .find({}, { projection: { order: 1 } })
    .sort({ order: -1 })
    .limit(1)
    .toArray()
  return typeof last?.order === 'number' ? last.order + 1 : 0
}
export async function insertProject(value: ProjectInput, recordId: ObjectId) {
  const now = new Date()
  await (await collection('projects')).insertOne({ ...value, _id: recordId, createdAt: now, updatedAt: now })
}
export async function setProjectStatus(recordId: string, status: ProjectInput['status']) {
  const objectId = id(recordId)
  if (!objectId) return false
  return (await (await collection('projects')).updateOne({ _id: objectId }, { $set: { status } })).matchedCount > 0
}
// Saves the carousel order: the first id gets 0, the next 1, and so on.
export async function reorderProjects(recordIds: string[]) {
  const ids = recordIds.map(id)
  if (ids.some(objectId => !objectId)) return false
  const rows = await collection('projects')
  if (ids.length)
    await rows.bulkWrite(
      ids.map((objectId, index) => ({ updateOne: { filter: { _id: objectId! }, update: { $set: { order: index } } } }))
    )
  return true
}
export async function saveProject(value: ProjectInput, recordId?: string) {
  const rows = await collection('projects')
  const now = new Date()
  if (recordId) {
    const objectId = id(recordId)
    if (!objectId) return false
    return (await rows.updateOne({ _id: objectId }, { $set: { ...value, updatedAt: now } })).matchedCount > 0
  }
  await rows.insertOne({ ...value, createdAt: now, updatedAt: now })
  return true
}
export async function deleteRecord(kind: 'entries' | 'projects' | 'guest_notes', recordId: string) {
  const objectId = id(recordId)
  return objectId ? (await (await collection(kind)).deleteOne({ _id: objectId })).deletedCount > 0 : false
}

function toGuestNote(row: Document): GuestNote {
  return {
    id: row._id.toString(),
    message: row.message,
    name: row.name ?? '',
    color: row.color,
    status: row.status,
    createdAt: row.createdAt?.toISOString?.() ?? ''
  }
}
export async function listGuestNotes(limit = 40): Promise<GuestNote[]> {
  const rows = await (
    await collection('guest_notes')
  )
    .find({ status: 'approved' }, { projection: { ipHash: 0 } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray()
  return rows.map(toGuestNote)
}
// Owner view: notes waiting for review first, newest first inside each group.
export async function listOwnerGuestNotes(): Promise<GuestNote[]> {
  const rows = await (
    await collection('guest_notes')
  )
    .find({}, { projection: { ipHash: 0 } })
    .sort({ status: -1, createdAt: -1 })
    .limit(300)
    .toArray()
  return rows.map(toGuestNote)
}
export async function countPendingGuestNotes() {
  return (await collection('guest_notes')).countDocuments({ status: 'pending' })
}
export async function insertGuestNote(note: GuestNoteInput, ipHash: string) {
  await (await collection('guest_notes')).insertOne({ ...note, status: 'pending', ipHash, createdAt: new Date() })
}
export async function setGuestNoteStatus(recordId: string, status: GuestNote['status']) {
  const objectId = id(recordId)
  if (!objectId) return false
  return (await (await collection('guest_notes')).updateOne({ _id: objectId }, { $set: { status } })).matchedCount > 0
}
// Counts note submissions per visitor in a rolling window, the same way sign-in attempts are counted.
export async function takeNoteAttempt(key: string, limit: number, windowMs: number) {
  const now = new Date()
  const withinWindow = { $gt: ['$expiresAt', now] }
  const attempt = await (
    await database()
  )
    .collection<{ _id: string; expiresAt: Date; count: number }>('note_attempts')
    .findOneAndUpdate(
      { _id: key },
      [
        {
          $set: {
            expiresAt: { $cond: [withinWindow, '$expiresAt', new Date(now.getTime() + windowMs)] },
            count: { $cond: [withinWindow, { $min: [{ $add: ['$count', 1] }, limit + 1] }, 1] }
          }
        }
      ],
      { upsert: true, returnDocument: 'after' }
    )
  return Boolean(attempt && attempt.count <= limit)
}

// Published entries since a date that may carry a picture (a cover or an image in the body), for the month dial.
export async function listMonthEntries(since: Date) {
  const rows = await (
    await collection('entries')
  )
    .find(
      {
        status: 'published',
        createdAt: { $gte: since },
        $or: [{ cover: { $nin: ['', null] } }, { 'body.zh': /!\[/ }, { 'body.en': /!\[/ }]
      },
      { projection: { slug: 1, kind: 1, title: 1, summary: 1, body: 1, cover: 1, createdAt: 1 } }
    )
    .sort({ createdAt: -1 })
    .limit(120)
    .toArray()
  return rows.map(row => serialize<Entry>({ cover: '', ...row }))
}

export async function getExperience(): Promise<ExperienceInput> {
  const row = await (await collection('settings')).findOne({ key: 'experience' })
  const parsed = experienceSchema.safeParse({
    items: row?.items ?? [],
    more: row?.more ?? { enabled: false, description: {} }
  })
  return parsed.success ? parsed.data : { items: [], more: { enabled: false, description: {} } }
}
export async function saveExperience(value: ExperienceInput) {
  await (
    await collection('settings')
  ).updateOne({ key: 'experience' }, { $set: { key: 'experience', ...value, updatedAt: new Date() } }, { upsert: true })
}
