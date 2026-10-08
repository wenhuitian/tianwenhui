import { NextResponse, type NextRequest } from 'next/server'
import { clearSession, setSession, verifyCredentials } from '@/lib/auth'
import { apiError, ownerRequest } from '@/lib/http'

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 })
  try {
    const { email, password } = await request.json()
    if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 || password.length > 1024)
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 400 })
    const address = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
    if (!(await verifyCredentials(email, password, address)))
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
    await setSession()
    return NextResponse.json({ ok: true })
  } catch (error) {
    return apiError(error)
  }
}
export async function DELETE(request: NextRequest) {
  const denied = await ownerRequest(request)
  if (denied) return denied
  await clearSession()
  return NextResponse.json({ ok: true })
}
