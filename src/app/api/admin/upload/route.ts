import { NextResponse, type NextRequest } from 'next/server'
import { v2 as cloudinary } from 'cloudinary'
import { database } from '@/lib/db'
import { apiError, ownerRequest } from '@/lib/http'

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export async function POST(request: NextRequest) {
  const denied = await ownerRequest(request)
  if (denied) return denied
  try {
    const file = (await request.formData()).get('file')
    if (!(file instanceof File) || !ALLOWED_TYPES.has(file.type) || file.size > MAX_UPLOAD_BYTES || !file.size)
      return NextResponse.json({ error: 'Use a JPG, PNG, WebP or AVIF under 10 MB' }, { status: 400 })
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET)
      return NextResponse.json({ error: 'Media service is not configured' }, { status: 503 })
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    })
    const bytes = Buffer.from(await file.arrayBuffer())
    const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'personal-archive', resource_type: 'image' },
        (error, uploaded) => (error || !uploaded ? reject(error || new Error('Upload failed')) : resolve(uploaded))
      )
      stream.end(bytes)
    })
    await (await database()).collection('media').insertOne({
      url: result.secure_url,
      publicId: result.public_id,
      name: file.name,
      type: file.type,
      size: file.size,
      createdAt: new Date()
    })
    return NextResponse.json({ url: result.secure_url })
  } catch (error) {
    return apiError(error)
  }
}
