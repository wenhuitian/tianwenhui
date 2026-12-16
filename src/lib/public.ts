import {
  countPublishedEntries,
  countPublishedProjects,
  getExperience,
  getPhotoWall,
  getProfile,
  listEntries,
  listGuestNotes,
  listMonthEntries,
  listProjects
} from './db'
import { DIAL_MONTHS, lastMonths, monthStart, type MonthEntry } from './month-dial'
import type { Entry, ExperienceInput, GuestNote, PhotoWallInput, ProfileInput, Project } from './schema'

export type PublicData = {
  profile: ProfileInput | null
  entries: Entry[]
  projects: Project[]
  photoWall: PhotoWallInput | null
  counts: Partial<Record<Entry['kind'], number>>
  guestNotes: GuestNote[]
  monthEntries: MonthEntry[]
  experience: ExperienceInput
  isUnavailable: boolean
}

const EMPTY: Omit<PublicData, 'isUnavailable'> = {
  profile: null,
  entries: [],
  projects: [],
  photoWall: null,
  counts: {},
  guestNotes: [],
  monthEntries: [],
  experience: { items: [], more: { enabled: false, description: {} } }
}

export async function publicData(): Promise<PublicData> {
  if (!process.env.MONGODB_URI) return { ...EMPTY, isUnavailable: false }
  try {
    const [first] = lastMonths(new Date(), DIAL_MONTHS)
    const [profile, entries, projects, photoWall, counts, guestNotes, monthEntries, experience] = await Promise.all([
      getProfile(),
      listEntries({ limit: 24 }),
      listProjects(),
      getPhotoWall(),
      countPublishedEntries(),
      // A missing or unreadable note collection should not take the homepage down.
      listGuestNotes().catch(() => []),
      listMonthEntries(monthStart(first.year, first.month)),
      getExperience()
    ])
    return { profile, entries, projects, photoWall, counts, guestNotes, monthEntries, experience, isUnavailable: false }
  } catch (error) {
    console.error('Public content unavailable', error)
    return { ...EMPTY, isUnavailable: true }
  }
}

export type HomeSectionFlags = { experience: boolean; projects: boolean; documents: boolean }

export function hasExperience(experience: ExperienceInput) {
  return experience.items.some(item => item.enabled) || experience.more.enabled
}

// Which homepage sections have content, for the header navigation on every page.
export async function homeSectionFlags(): Promise<HomeSectionFlags> {
  if (!process.env.MONGODB_URI) return { experience: false, projects: false, documents: false }
  const [experience, projects, entries] = await Promise.all([
    getExperience().catch(() => null),
    countPublishedProjects().catch(() => 0),
    countPublishedEntries().catch(() => ({}))
  ])
  return {
    experience: experience ? hasExperience(experience) : false,
    projects: projects > 0,
    documents: Object.values(entries).some(count => (count ?? 0) > 0)
  }
}
