import 'server-only'

import { createHmac, randomBytes, scrypt as deriveKey, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { cookies } from 'next/headers'
import { database } from './db'

const scrypt = promisify(deriveKey)
const COOKIE_NAME = 'archive_work_writer'
const SESSION_AGE = 60 * 60 * 12
const ATTEMPT_WINDOW = 60_000
const ATTEMPT_LIMIT = 10

function writerConfig() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const [salt, hash] = (process.env.ADMIN_PASSWORD_HASH ?? '').split(':')
  const secret = process.env.SESSION_SECRET
  if (email && salt && /^[0-9a-f]{128}$/i.test(hash ?? '') && secret && secret.length >= 32 && process.env.MONGODB_URI)
    return { email, salt, hash, secret }
  return null
}

export function isWriterConfigured() {
  return Boolean(writerConfig())
}

function sign(payload: string, config: NonNullable<ReturnType<typeof writerConfig>>) {
  return createHmac('sha256', config.secret)
    .update(JSON.stringify([COOKIE_NAME, config.email, config.salt, config.hash, payload]))
    .digest()
}

export async function isWorkWriter() {
  const config = writerConfig()
  const token = (await cookies()).get(COOKIE_NAME)?.value
  const match = token?.match(/^(\d{13}\.[0-9a-f]{32})\.([0-9a-f]{64})$/)
  if (!config || !match || Number(match[1].slice(0, 13)) <= Date.now()) return false
  return timingSafeEqual(Buffer.from(match[2], 'hex'), sign(match[1], config))
}

export async function signInWorkWriter(email: string, password: string) {
  const config = writerConfig()
  if (!config) return 'unavailable'

  const now = new Date()
  const attempts = (await database()).collection<{ _id: string; expiresAt: Date; count: number }>('login_attempts')
  const withinWindow = { $gt: ['$expiresAt', now] }
  const attempt = await attempts.findOneAndUpdate(
    { _id: 'work-writer' },
    [
      {
        $set: {
          expiresAt: { $cond: [withinWindow, '$expiresAt', new Date(now.getTime() + ATTEMPT_WINDOW)] },
          count: { $cond: [withinWindow, { $min: [{ $add: ['$count', 1] }, ATTEMPT_LIMIT + 1] }, 1] }
        }
      }
    ],
    { upsert: true, returnDocument: 'after' }
  )
  if (!attempt || attempt.count > ATTEMPT_LIMIT) return 'rateLimited'

  const actual = (await scrypt(password, config.salt, 64)) as Buffer
  if (!timingSafeEqual(actual, Buffer.from(config.hash, 'hex')) || email.trim().toLowerCase() !== config.email)
    return 'credentials'

  const payload = `${Date.now() + SESSION_AGE * 1000}.${randomBytes(16).toString('hex')}`
  ;(await cookies()).set(COOKIE_NAME, `${payload}.${sign(payload, config).toString('hex')}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_AGE
  })
  return 'ok'
}

export async function signOutWorkWriter() {
  ;(await cookies()).delete(COOKIE_NAME)
}
