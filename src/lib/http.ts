import { NextResponse, type NextRequest } from 'next/server'
import { isAuthenticated } from './auth'

export async function ownerRequest(request: NextRequest) {
  if (!(await isAuthenticated())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 })
  return null
}
export function apiError(error: unknown) {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000)
    return NextResponse.json({ error: 'Slug already exists' }, { status: 409 })
  console.error(error)
  return NextResponse.json({ error: 'Request failed' }, { status: 500 })
}
