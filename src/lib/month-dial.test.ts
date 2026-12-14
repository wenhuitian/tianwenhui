import { describe, expect, it } from 'vitest'
import { buildMonthSlots, firstImage, lastMonths, monthStart, shanghaiMonth, type MonthEntry } from './month-dial'

const entry = (id: string, createdAt: string, extra: Partial<MonthEntry> = {}): MonthEntry => ({
  id,
  slug: `life-${id}`,
  kind: 'life',
  title: { zh: `标题 ${id}`, en: `Title ${id}` },
  summary: { zh: '摘要' },
  body: { zh: '正文' },
  cover: 'https://example.com/a.jpg',
  createdAt,
  ...extra
})

describe('months in Shanghai time', () => {
  it('puts a late UTC evening on the next Shanghai day and month', () => {
    expect(shanghaiMonth(new Date('2026-11-30T17:30:00Z'))).toEqual({ year: 2026, month: 12 })
    expect(shanghaiMonth(new Date('2026-11-30T15:30:00Z'))).toEqual({ year: 2026, month: 11 })
  })

  it('lists the last 12 months, oldest first, across a year boundary', () => {
    const months = lastMonths(new Date('2027-02-10T04:00:00Z'))
    expect(months).toHaveLength(12)
    expect(months[0]).toEqual({ year: 2026, month: 3 })
    expect(months[9]).toEqual({ year: 2026, month: 12 })
    expect(months[11]).toEqual({ year: 2027, month: 2 })
  })

  it('starts a month at Shanghai midnight', () => {
    expect(monthStart(2026, 1).toISOString()).toBe('2025-12-31T16:00:00.000Z')
  })
})

describe('building the month dial', () => {
  const now = new Date('2026-12-14T04:00:00Z')

  it('fills every month, using built-in photos where there is no entry', () => {
    const slots = buildMonthSlots(now, [], 'zh')
    expect(slots).toHaveLength(12)
    expect(slots.every(slot => slot.isPlaceholder && slot.src.startsWith('/photo-wall/'))).toBe(true)
    expect(slots[11]).toMatchObject({ year: 2026, month: 12, label: '12月', fullLabel: '2026年12月' })
    expect(new Set(slots.map(slot => slot.src)).size).toBeGreaterThan(6)
  })

  it('prefers a life entry, then the newest entry, in the same month', () => {
    const slots = buildMonthSlots(
      now,
      [
        entry('work-new', '2026-12-10T02:00:00Z', { kind: 'work' }),
        entry('life-old', '2026-12-02T02:00:00Z'),
        entry('life-new', '2026-12-05T02:00:00Z')
      ],
      'zh'
    )
    expect(slots[11]).toMatchObject({ title: '标题 life-new', href: '/zh/journal/life-life-new', isPlaceholder: false })
  })

  it('uses the first image in the body when there is no cover, and skips entries without pictures', () => {
    const slots = buildMonthSlots(
      now,
      [
        entry('plain', '2026-11-20T02:00:00Z', { cover: '', body: { zh: '只有文字' } }),
        entry('inline', '2026-10-20T02:00:00Z', {
          cover: '',
          body: { zh: '看 ![海](https://example.com/sea.jpg) 这里' }
        })
      ],
      'en'
    )
    expect(slots[10].isPlaceholder).toBe(true)
    expect(slots[9]).toMatchObject({ src: 'https://example.com/sea.jpg', label: 'Oct', fullLabel: 'October 2026' })
  })

  it('asks Cloudinary for a resized copy', () => {
    const [slot] = buildMonthSlots(
      now,
      [entry('c', '2026-01-03T02:00:00Z', { cover: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg' })],
      'zh'
    )
    expect(slot.src).toBe('https://res.cloudinary.com/demo/image/upload/c_limit,w_560,f_auto,q_auto/v1/a.jpg')
  })

  it('finds a cover before body images', () => {
    expect(firstImage({ cover: 'https://example.com/c.jpg', body: { zh: '![x](https://example.com/b.jpg)' } })).toBe(
      'https://example.com/c.jpg'
    )
  })
})
