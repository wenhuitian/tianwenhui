// Data for the homepage month dial: the last 12 months, one photo per month. Pure, so it can be tested.
import { localize, type Locale, type Localized } from './i18n'
import { DEFAULT_PHOTOS, defaultPhotoSrc } from './photo-wall-defaults'
import { sizedUrl } from './photo-wall'
import type { Entry } from './schema'

export const DIAL_MONTHS = 12
const TIME_ZONE = 'Asia/Shanghai'
// Shanghai has no daylight saving time, so the offset is fixed.
const OFFSET_MS = 8 * 60 * 60 * 1000

export type MonthEntry = Pick<Entry, 'id' | 'slug' | 'kind' | 'title' | 'summary' | 'body' | 'cover' | 'createdAt'>

export type MonthSlot = {
  key: string
  year: number
  month: number
  label: string
  fullLabel: string
  src: string
  focus: string
  title: string
  summary: string
  date: string
  href?: string
  credit?: string
  isPlaceholder: boolean
}

export function shanghaiMonth(date: Date) {
  const shifted = new Date(date.getTime() + OFFSET_MS)
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 }
}

// The instant a Shanghai month starts.
export function monthStart(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1) - OFFSET_MS)
}

// Oldest first, ending with the current month.
export function lastMonths(now: Date, count = DIAL_MONTHS) {
  const { year, month } = shanghaiMonth(now)
  return Array.from({ length: count }, (_, index) => {
    const offset = count - 1 - index
    const total = year * 12 + (month - 1) - offset
    return { year: Math.floor(total / 12), month: (total % 12) + 1 }
  })
}

export function firstImage(entry: Pick<Entry, 'cover' | 'body'>) {
  if (entry.cover) return entry.cover
  const body = `${entry.body.zh ?? ''}\n${entry.body.en ?? ''}`
  return body.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)/)?.[1] ?? ''
}

function labels(year: number, month: number, locale: Locale) {
  if (locale === 'zh') return { label: `${month}月`, fullLabel: `${year}年${month}月` }
  const date = new Date(Date.UTC(year, month - 1, 15))
  return {
    label: new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(date),
    fullLabel: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)
  }
}

function text(value: Localized, locale: Locale) {
  return localize(value, locale).text
}

const PLACEHOLDERS = DEFAULT_PHOTOS.filter(photo => photo.category !== 'work')

// One slot per month. A month uses its newest life entry with a picture, then any other entry with a
// picture; months without one get a built-in photo, chosen by month so it stays the same between visits.
export function buildMonthSlots(now: Date, entries: MonthEntry[], locale: Locale): MonthSlot[] {
  const byMonth = new Map<string, MonthEntry[]>()
  for (const entry of entries) {
    if (!entry.createdAt || !firstImage(entry)) continue
    const { year, month } = shanghaiMonth(new Date(entry.createdAt))
    const key = `${year}-${month}`
    byMonth.set(key, [...(byMonth.get(key) ?? []), entry])
  }
  const dateFormat = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: TIME_ZONE
  })

  return lastMonths(now).map(({ year, month }) => {
    const key = `${year}-${month}`
    const names = labels(year, month, locale)
    const candidates = (byMonth.get(key) ?? []).sort(
      (first, second) =>
        Number(second.kind === 'life') - Number(first.kind === 'life') ||
        second.createdAt.localeCompare(first.createdAt)
    )
    const entry = candidates[0]
    if (entry)
      return {
        key,
        year,
        month,
        ...names,
        src: sizedUrl(firstImage(entry), 560),
        focus: '50% 50%',
        title: text(entry.title, locale),
        summary: text(entry.summary, locale),
        date: dateFormat.format(new Date(entry.createdAt)),
        href: `/${locale}/journal/${entry.slug}`,
        isPlaceholder: false
      }
    const photo = PLACEHOLDERS[(year * 12 + month) % PLACEHOLDERS.length]
    return {
      key,
      year,
      month,
      ...names,
      src: defaultPhotoSrc(photo.id, 'sm'),
      focus: `${photo.focusX}% ${photo.focusY}%`,
      title: text(photo.title, locale),
      summary: '',
      date: '',
      credit: photo.credit,
      isPlaceholder: true
    }
  })
}
