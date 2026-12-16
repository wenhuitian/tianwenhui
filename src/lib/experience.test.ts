import { describe, expect, it } from 'vitest'
import { experienceEras, experienceInitial, experienceRange, sortExperience } from './experience'
import { experienceItemSchema, experienceSchema, type ExperienceItem } from './schema'

const item = (id: string, start: string, end = '', org = id): ExperienceItem => ({
  id,
  org: { zh: org, en: org },
  role: { zh: '工程师', en: 'Engineer' },
  logo: '',
  start,
  end,
  description: {},
  link: '',
  enabled: true
})

// The reference timeline: three ongoing roles, then finished ones by end date.
const timeline = [
  item('aws', '2021-08', '2023-06'),
  item('digenius', '2026-05'),
  item('superstars', '2025-05', '2025-08'),
  item('ta', '2025-09', '2026-05'),
  item('dji', '2026-11'),
  item('molar', '2026-08', '2026-11'),
  item('club', '2025-01', '2026-05'),
  item('promptlint', '2025-08')
]

describe('ordering the timeline', () => {
  it('puts ongoing roles first, then finished roles by end month and start month', () => {
    expect(sortExperience(timeline).map(entry => entry.id)).toEqual([
      'dji',
      'digenius',
      'promptlint',
      'molar',
      'ta',
      'club',
      'superstars',
      'aws'
    ])
  })

  it('groups neighbours into eras', () => {
    expect(experienceEras(sortExperience(timeline), '至今')).toEqual([
      { key: 'now', label: '至今', count: 3 },
      { key: '2026', label: '2026', count: 3 },
      { key: '2025', label: '2025', count: 1 },
      { key: '2023', label: '2023', count: 1 }
    ])
  })
})

describe('labels', () => {
  it('formats ranges in both languages', () => {
    expect(experienceRange(item('a', '2026-11'), 'zh')).toBe('2026年11月至今')
    expect(experienceRange(item('a', '2026-08', '2026-11'), 'zh')).toBe('2026年8月—2026年11月')
    expect(experienceRange(item('a', '2026-08', '2026-11'), 'en')).toBe('Aug 2026 – Nov 2026')
    expect(experienceRange(item('a', '2025-01'), 'en')).toBe('Jan 2025 – Present')
  })

  it('uses the first character of the organisation when there is no logo', () => {
    expect(experienceInitial(item('a', '2025-01', '', '大疆创新'), 'zh')).toBe('大')
    expect(experienceInitial(item('a', '2025-01', '', 'amazon'), 'en')).toBe('A')
  })
})

describe('validating experience', () => {
  it('accepts a complete role', () => {
    expect(experienceItemSchema.safeParse(item('a', '2025-01', '2025-03')).success).toBe(true)
  })

  it.each([
    ['an end before the start', { end: '2024-12' }],
    ['a malformed month', { start: '2025-13' }],
    ['no organisation', { org: { zh: '', en: '' } }],
    ['no role', { role: {} }],
    ['a script link', { link: 'javascript:alert(1)' }]
  ])('rejects %s', (_label, patch) => {
    expect(experienceItemSchema.safeParse({ ...item('a', '2025-01', '2025-03'), ...patch }).success).toBe(false)
  })

  it('limits the timeline to 30 roles', () => {
    const items = Array.from({ length: 31 }, (_, index) => item(`r${index}`, '2025-01'))
    expect(experienceSchema.safeParse({ items, more: { enabled: false, description: {} } }).success).toBe(false)
  })
})
