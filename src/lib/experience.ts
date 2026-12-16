// Ordering, grouping and date labels for the experience timeline. Pure, so they can be tested.
import { localize, type Locale } from './i18n'
import type { ExperienceItem } from './schema'

export type ExperienceEra = { key: string; label: string; count: number }

// Ongoing roles first, newest start first; then finished roles by end month, then start month.
export function sortExperience(items: ExperienceItem[]) {
  return [...items].sort((first, second) => {
    const firstOngoing = !first.end
    const secondOngoing = !second.end
    if (firstOngoing !== secondOngoing) return firstOngoing ? -1 : 1
    if (!firstOngoing && first.end !== second.end) return second.end.localeCompare(first.end)
    return second.start.localeCompare(first.start)
  })
}

// Runs of neighbouring items that share a label: "now" for ongoing roles, otherwise the year a role ended.
export function experienceEras(sorted: ExperienceItem[], nowLabel: string): ExperienceEra[] {
  const eras: ExperienceEra[] = []
  for (const item of sorted) {
    const key = item.end ? item.end.slice(0, 4) : 'now'
    const last = eras[eras.length - 1]
    if (last?.key === key) last.count += 1
    else eras.push({ key, label: key === 'now' ? nowLabel : key, count: 1 })
  }
  return eras
}

function month(value: string, locale: Locale) {
  const [year, monthNumber] = value.split('-').map(Number)
  if (locale === 'zh') return `${year}年${monthNumber}月`
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, monthNumber - 1, 15))
  )
}

export function experienceRange(item: Pick<ExperienceItem, 'start' | 'end'>, locale: Locale) {
  const start = month(item.start, locale)
  if (!item.end) return locale === 'zh' ? `${start}至今` : `${start} – Present`
  return locale === 'zh' ? `${start}—${month(item.end, locale)}` : `${start} – ${month(item.end, locale)}`
}

// The first character of the organisation, shown when there is no logo.
export function experienceInitial(item: ExperienceItem, locale: Locale) {
  return Array.from(localize(item.org, locale).text.trim())[0]?.toUpperCase() ?? '·'
}
