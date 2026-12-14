import { z } from 'zod'

export const localizedSchema = z.object({ zh: z.string().max(30000).optional(), en: z.string().max(30000).optional() })
const url = z
  .string()
  .url()
  .refine(value => {
    try {
      return ['https:', 'http:', 'mailto:'].includes(new URL(value).protocol)
    } catch {
      return false
    }
  })
const imageUrl = z
  .string()
  .url()
  .refine(value => {
    try {
      return ['https:', 'http:'].includes(new URL(value).protocol)
    } catch {
      return false
    }
  })
export const entrySchema = z
  .object({
    kind: z.enum(['work', 'skill', 'tool', 'exploration', 'life']),
    status: z.enum(['draft', 'published', 'private']),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(100),
    title: localizedSchema,
    summary: localizedSchema,
    body: localizedSchema,
    tags: z.array(z.string().trim().min(1).max(40)).max(12),
    cover: imageUrl.or(z.literal('')).default(''),
    featured: z.boolean().default(false),
    // Owner-only grouping in the /write document list; public pages never read it.
    folder: z.string().trim().max(40).default('')
  })
  .refine(
    value => (value.title.zh && value.body.zh) || (value.title.en && value.body.en),
    'At least one complete translation is required'
  )
export const projectSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(100),
    status: z.enum(['draft', 'published']),
    title: localizedSchema,
    summary: localizedSchema,
    body: localizedSchema,
    role: localizedSchema,
    outcome: localizedSchema,
    cover: imageUrl.or(z.literal('')).default(''),
    tags: z.array(z.string().trim().min(1).max(40)).max(12),
    links: z.array(url).max(8),
    featured: z.boolean(),
    date: z.string().max(30)
  })
  .refine(value => Boolean(value.title.zh || value.title.en), 'A title is required')
export const profileSchema = z.object({
  name: localizedSchema,
  headline: localizedSchema,
  bio: localizedSchema,
  interests: localizedSchema,
  experience: localizedSchema,
  contacts: z.array(z.object({ label: z.string().trim().min(1).max(40), url })).max(10)
})
export const MAX_WALL_PHOTOS = 24
const caption = z.string().trim().max(80)
export const wallPhotoSchema = z.object({
  id: z.string().trim().min(1).max(100),
  imageUrl,
  title: z.object({ zh: caption.optional(), en: caption.optional() }),
  focusX: z.number().min(0).max(100).default(50),
  focusY: z.number().min(0).max(100).default(50),
  enabled: z.boolean().default(true)
})
// fillWithDefaults: empty places on the wall use the built-in photos; otherwise the owner's photos repeat.
export const photoWallSchema = z.object({
  photos: z.array(wallPhotoSchema).max(MAX_WALL_PHOTOS),
  fillWithDefaults: z.boolean().default(true)
})
export const NOTE_COLORS = ['yellow', 'pink', 'blue', 'green'] as const
export const NOTE_LIMITS = { message: 140, name: 24 } as const
// What a visitor may post to the note wall. Notes are plain text and wait for the owner's approval.
export const guestNoteSchema = z.object({
  message: z
    .string()
    .transform(value =>
      value
        .replace(/\r\n?/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    )
    .pipe(z.string().min(1).max(NOTE_LIMITS.message)),
  name: z.string().trim().min(1).max(NOTE_LIMITS.name),
  color: z.enum(NOTE_COLORS)
})
export type GuestNoteInput = z.infer<typeof guestNoteSchema>
export type GuestNote = GuestNoteInput & { id: string; status: 'pending' | 'approved'; createdAt: string }
export type EntryInput = z.infer<typeof entrySchema>
export type ProjectInput = z.infer<typeof projectSchema>
export type ProfileInput = z.infer<typeof profileSchema>
export type WallPhotoInput = z.infer<typeof wallPhotoSchema>
export type PhotoWallInput = z.infer<typeof photoWallSchema>
export type Entry = EntryInput & { id: string; createdAt: string; updatedAt: string }
export type EntrySummary = Omit<Entry, 'body'>
export type Project = ProjectInput & { id: string; createdAt: string; updatedAt: string }
