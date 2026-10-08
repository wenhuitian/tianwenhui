import { NextResponse, type NextRequest } from 'next/server'
import { deleteRecord, ensureIndexes, saveEntry, saveHeroSlides, saveProfile, saveProject } from '@/lib/db'
import { apiError, ownerRequest } from '@/lib/http'
import { entrySchema, heroSlidesSchema, profileSchema, projectSchema } from '@/lib/schema'

type Context = { params: Promise<{ resource: string }> }
export async function POST(request: NextRequest, context: Context) {
  const denied = await ownerRequest(request)
  if (denied) return denied
  const { resource } = await context.params
  try {
    const json = await request.json()
    if (resource === 'profile') {
      const parsed = profileSchema.safeParse(json)
      if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
      await saveProfile(parsed.data)
    } else if (resource === 'backgrounds') {
      const parsed = heroSlidesSchema.safeParse(json)
      if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
      await saveHeroSlides(parsed.data.slides)
    } else if (resource === 'entries' || resource === 'projects') {
      const parsed = (resource === 'entries' ? entrySchema : projectSchema).safeParse(json)
      if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
      await ensureIndexes()
      const recordId = typeof json.id === 'string' ? json.id : undefined
      const saved =
        resource === 'entries'
          ? await saveEntry(parsed.data as Parameters<typeof saveEntry>[0], recordId)
          : await saveProject(parsed.data as Parameters<typeof saveProject>[0], recordId)
      if (!saved) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    } else return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return apiError(error)
  }
}
export async function DELETE(request: NextRequest, context: Context) {
  const denied = await ownerRequest(request)
  if (denied) return denied
  const { resource } = await context.params
  if (resource !== 'entries' && resource !== 'projects')
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const recordId = new URL(request.url).searchParams.get('id')
  if (!recordId) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  try {
    return NextResponse.json({ ok: await deleteRecord(resource, recordId) })
  } catch (error) {
    return apiError(error)
  }
}
