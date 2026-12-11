import 'server-only'

import { v2 as cloudinary } from 'cloudinary'
import type { WriterTarget } from './sections'

export type UploadTarget = { url: string; fields: Record<string, string> }

function mediaConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim()
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim()
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim()
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null
}

export function isMediaConfigured() {
  return Boolean(mediaConfig())
}

// The browser uploads straight to Cloudinary. The signature locks the folder and formats and expires after an hour.
export function signUpload(folder: WriterTarget): UploadTarget | null {
  const config = mediaConfig()
  if (!config) return null
  const signed = {
    allowed_formats: 'jpg,png,webp,avif,gif',
    folder: `personal-archive/${folder}`,
    timestamp: String(Math.floor(Date.now() / 1000))
  }
  return {
    url: `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
    fields: {
      ...signed,
      api_key: config.apiKey,
      signature: cloudinary.utils.api_sign_request(signed, config.apiSecret)
    }
  }
}
