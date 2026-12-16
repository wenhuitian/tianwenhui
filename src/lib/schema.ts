import { z } from 'zod'
import { CONTACT_VALUE_MAX, isSafeContactValue } from './contact'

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
    date: z.string().max(30),
    // Position in the homepage carousel, smallest first. Set by the owner's ordering in /write.
    order: z.number().int().min(0).default(0)
  })
  .refine(value => Boolean(value.title.zh || value.title.en), { message: 'A title is required', path: ['title'] })
export const profileSchema = z.object({
  name: localizedSchema,
  headline: localizedSchema,
  bio: localizedSchema,
  // Shown in the Contact section; the site's default wording is used while it is empty.
  contactIntro: localizedSchema.default({}),
  // "url" holds whatever the owner typed: a link, an email address, a phone number or an account name.
  contacts: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        url: z.string().trim().min(1).max(CONTACT_VALUE_MAX).refine(isSafeContactValue)
      })
    )
    .max(10)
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
export const MAX_EXPERIENCE = 30
const yearMonth = z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/)
const shortText = (max: number) =>
  z.object({ zh: z.string().trim().max(max).optional(), en: z.string().trim().max(max).optional() })
export const experienceItemSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    org: shortText(80),
    role: shortText(80),
    logo: imageUrl.or(z.literal('')).default(''),
    // "YYYY-MM"; an empty end means the role is ongoing.
    start: yearMonth,
    end: yearMonth.or(z.literal('')).default(''),
    description: shortText(3000),
    link: url.or(z.literal('')).default(''),
    enabled: z.boolean().default(true)
  })
  .refine(value => Boolean(value.org.zh || value.org.en), { message: 'org', path: ['org'] })
  .refine(value => Boolean(value.role.zh || value.role.en), { message: 'role', path: ['role'] })
  .refine(value => !value.end || value.end >= value.start, { message: 'range', path: ['end'] })
// The optional "more" node at the end of the timeline, for other academic, club and internship roles.
export const experienceSchema = z.object({
  items: z.array(experienceItemSchema).max(MAX_EXPERIENCE),
  more: z.object({ enabled: z.boolean().default(false), description: shortText(3000) })
})
export type ExperienceItem = z.infer<typeof experienceItemSchema>
export type ExperienceInput = z.infer<typeof experienceSchema>
export type EntryInput = z.infer<typeof entrySchema>
export type ProjectInput = z.infer<typeof projectSchema>
export type ProfileInput = z.infer<typeof profileSchema>
export type WallPhotoInput = z.infer<typeof wallPhotoSchema>
export type PhotoWallInput = z.infer<typeof photoWallSchema>
export type Entry = EntryInput & { id: string; createdAt: string; updatedAt: string }
export type EntrySummary = Omit<Entry, 'body'>
export type Project = ProjectInput & { id: string; createdAt: string; updatedAt: string }
