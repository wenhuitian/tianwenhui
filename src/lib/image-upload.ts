// Browser-side image handling for the writer: shrink photos before upload, then post them to the signed target.
// Only this file and lib/media.ts know about Cloudinary, so switching to OSS or COS later stays local.
import type { UploadTarget } from './media'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_SOURCE_BYTES = 40 * 1024 * 1024
const MAX_EDGE = 2560
const QUALITY = 0.85

export type PreparedImage = { file: Blob; name: string }
export type PrepareError = 'type' | 'size'

function rename(name: string, extension: string) {
  return `${name.replace(/\.[^.]+$/, '') || 'image'}.${extension}`
}

function encode(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, QUALITY))
}

// Re-encoding also drops EXIF metadata, so phone photos do not publish their GPS location.
export async function prepareImage(source: File): Promise<PreparedImage | PrepareError> {
  if (!source.type.startsWith('image/')) return 'type'
  if (source.type === 'image/gif') return source.size <= MAX_UPLOAD_BYTES ? { file: source, name: source.name } : 'size'
  if (source.size > MAX_SOURCE_BYTES) return 'size'

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' })
  } catch {
    return 'type'
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close()
    return 'type'
  }
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  let blob = await encode(canvas, 'image/webp')
  let extension = 'webp'
  // Older Safari cannot encode WebP and silently returns PNG; use JPEG on a white background instead.
  if (!blob || blob.type !== 'image/webp') {
    const flat = document.createElement('canvas')
    flat.width = canvas.width
    flat.height = canvas.height
    const flatContext = flat.getContext('2d')
    if (!flatContext) return 'type'
    flatContext.fillStyle = '#ffffff'
    flatContext.fillRect(0, 0, flat.width, flat.height)
    flatContext.drawImage(canvas, 0, 0)
    blob = await encode(flat, 'image/jpeg')
    extension = 'jpg'
  }
  if (!blob) return 'type'
  if (blob.size > MAX_UPLOAD_BYTES) return 'size'
  return { file: blob, name: rename(source.name, extension) }
}

export async function uploadImage(target: UploadTarget, image: PreparedImage) {
  const data = new FormData()
  for (const [key, value] of Object.entries(target.fields)) data.set(key, value)
  data.set('file', image.file, image.name)
  const response = await fetch(target.url, { method: 'POST', body: data })
  if (!response.ok) throw new Error(`Upload failed with ${response.status}`)
  const { secure_url: url } = (await response.json()) as { secure_url?: unknown }
  if (typeof url !== 'string' || !url.startsWith('https://res.cloudinary.com/')) throw new Error('Unexpected response')
  return url
}
