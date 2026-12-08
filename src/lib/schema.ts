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
    featured: z.boolean().default(false)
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
export const heroSlideSchema = z.object({
  id: z.string().trim().min(1).max(100),
  imageUrl,
  mobileImageUrl: imageUrl.or(z.literal('')).default(''),
  title: localizedSchema,
  location: z.string().trim().max(80).default(''),
  date: z.string().trim().max(30).default(''),
  focusX: z.number().min(0).max(100).default(50),
  focusY: z.number().min(0).max(100).default(50),
  overlay: z.number().min(0.2).max(0.85).default(0.58),
  enabled: z.boolean().default(true)
})
export const heroSlidesSchema = z.object({ slides: z.array(heroSlideSchema).max(12) })
export type EntryInput = z.infer<typeof entrySchema>
export type ProjectInput = z.infer<typeof projectSchema>
export type ProfileInput = z.infer<typeof profileSchema>
export type HeroSlide = z.infer<typeof heroSlideSchema>
export type Entry = EntryInput & { id: string; createdAt: string; updatedAt: string }
export type Project = ProjectInput & { id: string; createdAt: string; updatedAt: string }
