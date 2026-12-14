import { describe, expect, it } from 'vitest'
import { DEFAULT_PHOTOS } from './photo-wall-defaults'
import { WALL_LAYOUTS, WALL_SIZE, wallPhotos } from './photo-wall'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const photo = (id: string, enabled = true) => ({
  id,
  imageUrl: `https://res.cloudinary.com/demo/image/upload/v1/personal-archive/wall/${id}.webp`,
  title: { zh: id },
  focusX: 50,
  focusY: 50,
  enabled
})

describe('photo wall layouts', () => {
  it.each(Object.entries(WALL_LAYOUTS))('%s fills every cell exactly once', (_name, layout) => {
    const covered = new Map<string, number>()
    for (const cell of layout.cells) {
      expect(cell.x + cell.w - 1).toBeLessThanOrEqual(layout.columns)
      expect(cell.y + cell.h - 1).toBeLessThanOrEqual(layout.rows)
      for (let x = cell.x; x < cell.x + cell.w; x++)
        for (let y = cell.y; y < cell.y + cell.h; y++) covered.set(`${x},${y}`, (covered.get(`${x},${y}`) ?? 0) + 1)
    }
    expect(covered.size).toBe(layout.columns * layout.rows)
    expect([...covered.values()].every(count => count === 1)).toBe(true)
  })

  it('lists larger cells before smaller ones', () => {
    for (const layout of Object.values(WALL_LAYOUTS)) {
      const areas = layout.cells.map(cell => cell.w * cell.h)
      expect(areas).toEqual([...areas].sort((first, second) => second - first))
    }
  })

  it('ships both sizes of every built-in photo', () => {
    expect(DEFAULT_PHOTOS.length).toBeGreaterThanOrEqual(WALL_SIZE)
    for (const item of DEFAULT_PHOTOS)
      for (const size of ['sm', 'lg'])
        expect(existsSync(join(process.cwd(), 'public/photo-wall', `${item.id}-${size}.webp`))).toBe(true)
  })
})

describe('choosing wall photos', () => {
  it('uses the built-in photos when the owner has none', () => {
    const photos = wallPhotos({ photos: [], fillWithDefaults: true })
    expect(photos).toHaveLength(WALL_SIZE)
    expect(photos[0].key).toBe(DEFAULT_PHOTOS[0].id)
  })

  it('puts the owner photos first and fills the rest with built-in photos', () => {
    const photos = wallPhotos({ photos: [photo('a'), photo('hidden', false), photo('b')], fillWithDefaults: true })
    expect(photos.slice(0, 3).map(item => item.key)).toEqual(['owner-a', 'owner-b', DEFAULT_PHOTOS[0].id])
    expect(photos).toHaveLength(WALL_SIZE)
  })

  it('repeats the owner photos when filling with built-in photos is off', () => {
    const photos = wallPhotos({ photos: [photo('a'), photo('b')], fillWithDefaults: false })
    expect(photos).toHaveLength(WALL_SIZE)
    expect(photos.every(item => item.key.startsWith('owner-'))).toBe(true)
    expect(new Set(photos.map(item => item.key)).size).toBe(WALL_SIZE)
  })

  it('asks Cloudinary for resized copies', () => {
    const [first] = wallPhotos({ photos: [photo('a')], fillWithDefaults: true })
    expect(first.src).toContain('/image/upload/c_limit,w_560,f_auto,q_auto/v1/')
    expect(first.srcLarge).toContain('w_1080')
  })
})
