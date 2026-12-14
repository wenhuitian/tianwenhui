import {
  countPublishedEntries,
  getPhotoWall,
  getProfile,
  listEntries,
  listGuestNotes,
  listMonthEntries,
  listProjects
} from './db'
import { DIAL_MONTHS, lastMonths, monthStart, type MonthEntry } from './month-dial'
import type { Entry, GuestNote, PhotoWallInput, ProfileInput, Project } from './schema'

export type PublicData = {
  profile: ProfileInput | null
  entries: Entry[]
  projects: Project[]
  photoWall: PhotoWallInput | null
  counts: Partial<Record<Entry['kind'], number>>
  guestNotes: GuestNote[]
  monthEntries: MonthEntry[]
  isUnavailable: boolean
}

const EMPTY: Omit<PublicData, 'isUnavailable'> = {
  profile: null,
  entries: [],
  projects: [],
  photoWall: null,
  counts: {},
  guestNotes: [],
  monthEntries: []
}

export async function publicData(): Promise<PublicData> {
  if (!process.env.MONGODB_URI) return { ...EMPTY, isUnavailable: false }
  try {
    const [first] = lastMonths(new Date(), DIAL_MONTHS)
    const [profile, entries, projects, photoWall, counts, guestNotes, monthEntries] = await Promise.all([
      getProfile(),
      listEntries({ limit: 24 }),
      listProjects(),
      getPhotoWall(),
      countPublishedEntries(),
      // A missing or unreadable note collection should not take the homepage down.
      listGuestNotes().catch(() => []),
      listMonthEntries(monthStart(first.year, first.month))
    ])
    return { profile, entries, projects, photoWall, counts, guestNotes, monthEntries, isUnavailable: false }
  } catch (error) {
    console.error('Public content unavailable', error)
    return { ...EMPTY, isUnavailable: true }
  }
}
