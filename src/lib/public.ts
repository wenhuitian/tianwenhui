import { getHeroSlides, getProfile, listEntries, listProjects } from './db'
import type { Entry, HeroSlide, ProfileInput, Project } from './schema'

export async function publicData(): Promise<{
  profile: ProfileInput | null
  entries: Entry[]
  projects: Project[]
  heroSlides: HeroSlide[]
  isUnavailable: boolean
}> {
  if (!process.env.MONGODB_URI)
    return { profile: null, entries: [], projects: [], heroSlides: [], isUnavailable: false }
  try {
    const [profile, entries, projects, heroSlides] = await Promise.all([
      getProfile(),
      listEntries({ limit: 6 }),
      listProjects(),
      getHeroSlides()
    ])
    return { profile, entries, projects, heroSlides, isUnavailable: false }
  } catch (error) {
    console.error('Public content unavailable', error)
    return {
      profile: null,
      entries: [],
      projects: [],
      heroSlides: [],
      isUnavailable: Boolean(process.env.MONGODB_URI)
    }
  }
}
