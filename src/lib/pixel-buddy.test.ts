import { describe, expect, it } from 'vitest'
import { BUDDY_COLORS, BUDDY_COLUMNS, BUDDY_FRAMES, BUDDY_ROWS, frameRects, landingLedge } from './pixel-buddy'

describe('pixel buddy frames', () => {
  it.each(Object.entries(BUDDY_FRAMES))('%s is 12 by 16 and uses known colours', (_name, rows) => {
    expect(rows).toHaveLength(BUDDY_ROWS)
    for (const row of rows) {
      expect(row).toHaveLength(BUDDY_COLUMNS)
      for (const key of row) if (key !== '.') expect(BUDDY_COLORS[key]).toBeDefined()
    }
  })

  it('merges runs of the same colour into one rect', () => {
    expect(frameRects('idle')[0]).toEqual({ x: 4, y: 0, w: 4, fill: BUDDY_COLORS.h })
  })
})

describe('landing on a ledge', () => {
  const ledges = [
    { left: 0, right: 100, top: 300 },
    { left: 50, right: 200, top: 200 }
  ]

  it('lands on the first ledge crossed while falling', () => {
    expect(landingLedge(ledges, 80, 150, 350)).toBe(ledges[1])
  })

  it('ignores ledges outside the horizontal position', () => {
    expect(landingLedge(ledges, 20, 150, 350)).toBe(ledges[0])
  })

  it('ignores ledges above the starting point', () => {
    expect(landingLedge(ledges, 80, 250, 350)).toBe(ledges[0])
    expect(landingLedge(ledges, 150, 250, 350)).toBeNull()
  })
})
