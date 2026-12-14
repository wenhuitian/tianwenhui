// Layout and photo selection for the homepage photo wall. Pure so the layouts can be checked in tests.
import { DEFAULT_PHOTOS, defaultPhotoSrc } from './photo-wall-defaults'
import type { Localized } from './i18n'
import type { PhotoWallInput } from './schema'

export type WallPhoto = {
  key: string
  src: string
  srcLarge: string
  title: Localized
  color: string
  focusX: number
  focusY: number
  credit: string
}

// x and y are 1-based grid lines, w and h are spans. Big cells come first so the owner's first photos get them.
export type WallCell = { x: number; y: number; w: number; h: number }
export type WallLayout = { columns: number; rows: number; cells: WallCell[] }

export const WALL_LAYOUTS = {
  desktop: {
    columns: 7,
    rows: 4,
    cells: [
      { x: 1, y: 1, w: 2, h: 2 },
      { x: 3, y: 2, w: 2, h: 2 },
      { x: 5, y: 3, w: 2, h: 2 },
      { x: 4, y: 1, w: 2, h: 1 },
      { x: 2, y: 4, w: 2, h: 1 },
      { x: 6, y: 1, w: 1, h: 2 },
      { x: 7, y: 2, w: 1, h: 2 },
      { x: 1, y: 3, w: 1, h: 2 },
      { x: 3, y: 1, w: 1, h: 1 },
      { x: 7, y: 1, w: 1, h: 1 },
      { x: 5, y: 2, w: 1, h: 1 },
      { x: 2, y: 3, w: 1, h: 1 },
      { x: 4, y: 4, w: 1, h: 1 },
      { x: 7, y: 4, w: 1, h: 1 }
    ]
  },
  tablet: {
    columns: 4,
    rows: 5,
    cells: [
      { x: 1, y: 1, w: 2, h: 2 },
      { x: 2, y: 4, w: 2, h: 2 },
      { x: 2, y: 3, w: 2, h: 1 },
      { x: 4, y: 1, w: 1, h: 2 },
      { x: 1, y: 3, w: 1, h: 2 },
      { x: 4, y: 4, w: 1, h: 2 },
      { x: 3, y: 1, w: 1, h: 1 },
      { x: 3, y: 2, w: 1, h: 1 },
      { x: 4, y: 3, w: 1, h: 1 },
      { x: 1, y: 5, w: 1, h: 1 }
    ]
  },
  mobile: {
    columns: 3,
    rows: 6,
    cells: [
      { x: 1, y: 1, w: 2, h: 2 },
      { x: 2, y: 5, w: 2, h: 2 },
      { x: 3, y: 2, w: 1, h: 3 },
      { x: 2, y: 3, w: 1, h: 2 },
      { x: 1, y: 4, w: 1, h: 2 },
      { x: 3, y: 1, w: 1, h: 1 },
      { x: 1, y: 3, w: 1, h: 1 },
      { x: 1, y: 6, w: 1, h: 1 }
    ]
  }
} satisfies Record<string, WallLayout>

export type WallBreakpoint = keyof typeof WALL_LAYOUTS
export const WALL_SIZE = Math.max(...Object.values(WALL_LAYOUTS).map(layout => layout.cells.length))

export function defaultWallPhotos(): WallPhoto[] {
  return DEFAULT_PHOTOS.map(photo => ({
    key: photo.id,
    src: defaultPhotoSrc(photo.id, 'sm'),
    srcLarge: defaultPhotoSrc(photo.id, 'lg'),
    title: photo.title,
    color: photo.color,
    focusX: photo.focusX,
    focusY: photo.focusY,
    credit: photo.credit
  }))
}

// Cloudinary can resize on delivery; other hosts get the original URL for both sizes.
export function sizedUrl(url: string, width: number) {
  const match = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/)
  return match ? `${match[1]}c_limit,w_${width},f_auto,q_auto/${match[2]}` : url
}

export function ownerWallPhotos(wall: PhotoWallInput): WallPhoto[] {
  return wall.photos
    .filter(photo => photo.enabled && photo.imageUrl)
    .map(photo => ({
      key: `owner-${photo.id}`,
      src: sizedUrl(photo.imageUrl, 560),
      srcLarge: sizedUrl(photo.imageUrl, 1080),
      title: photo.title,
      color: '#3a4540',
      focusX: photo.focusX,
      focusY: photo.focusY,
      credit: ''
    }))
}

// Owner photos fill the wall first, in their saved order. Remaining places use the built-in photos,
// or repeat the owner's photos when the owner turned that off. With no owner photos the built-in set is used.
export function wallPhotos(wall: PhotoWallInput | null, size = WALL_SIZE): WallPhoto[] {
  const owner = wall ? ownerWallPhotos(wall) : []
  const defaults = defaultWallPhotos()
  if (!owner.length) return defaults.slice(0, size)
  if (owner.length >= size) return owner.slice(0, size)
  if (wall?.fillWithDefaults === false)
    return Array.from({ length: size }, (_, index) => {
      const photo = owner[index % owner.length]
      return index < owner.length ? photo : { ...photo, key: `${photo.key}-${index}` }
    })
  return [...owner, ...defaults.slice(0, size - owner.length)]
}

// Where each cell flies to when the wall breaks apart: away from the centre of the wall, nearer cells less.
export function scatterVector(cell: WallCell, layout: WallLayout) {
  const centerX = (cell.x - 1 + cell.w / 2) / layout.columns - 0.5
  const centerY = (cell.y - 1 + cell.h / 2) / layout.rows - 0.5
  const length = Math.hypot(centerX, centerY) || 1
  return { x: centerX / length, y: centerY / length, distance: Math.hypot(centerX, centerY) / Math.hypot(0.5, 0.5) }
}
