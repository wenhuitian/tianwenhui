import { MongoClient, ObjectId, type Collection, type Document } from 'mongodb'
import type { Entry, EntryInput, HeroSlide, ProfileInput, Project, ProjectInput } from './schema'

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
      .createIndexes([{ key: { slug: 1 }, unique: true }, { key: { status: 1, featured: -1, updatedAt: -1 } }])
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
    .sort({ featured: -1, updatedAt: -1 })
    .limit(Math.min(options.limit ?? 100, 100))
    .toArray()
  return rows.map(row => serialize<Entry>(row))
}
export async function getEntry(slug: string, isOwner = false): Promise<Entry | null> {
  const row = await (await collection('entries')).findOne({ slug, ...(!isOwner ? { status: 'published' } : {}) })
  return row ? serialize<Entry>(row) : null
}
export async function listProjects(isOwner = false): Promise<Project[]> {
  const rows = await (
    await collection('projects')
  )
    .find(isOwner ? {} : { status: 'published' })
    .sort({ featured: -1, updatedAt: -1 })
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
export async function getHeroSlides(): Promise<HeroSlide[]> {
  const row = await (await collection('settings')).findOne({ key: 'hero-slides' })
  return Array.isArray(row?.slides) ? (row.slides as HeroSlide[]) : []
}
export async function saveHeroSlides(slides: HeroSlide[]) {
  await (
    await collection('settings')
  ).updateOne({ key: 'hero-slides' }, { $set: { key: 'hero-slides', slides, updatedAt: new Date() } }, { upsert: true })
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
export async function deleteRecord(kind: 'entries' | 'projects', recordId: string) {
  const objectId = id(recordId)
  return objectId ? (await (await collection(kind)).deleteOne({ _id: objectId })).deletedCount > 0 : false
}
