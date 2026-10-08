import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { cookies } from 'next/headers'
import { database } from './db'

const scrypt = promisify(scryptCallback)
const COOKIE_NAME = 'archive_session'
const SESSION_AGE = 60 * 60 * 24 * 7
function secret() {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)
    throw new Error('SESSION_SECRET must be at least 32 characters')
  return process.env.SESSION_SECRET
}
function sign(value: string) {
  return createHmac('sha256', secret()).update(value).digest('hex')
}
export async function isAuthenticated() {
  const token = (await cookies()).get(COOKIE_NAME)?.value
  if (!token) return false
  const [expires, nonce, signature] = token.split('.')
  if (!expires || !nonce || !signature || !/^\d+$/.test(expires) || Number(expires) < Date.now()) return false
  const expected = sign(`${expires}.${nonce}`)
  return signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
}
export async function setSession() {
  const expires = String(Date.now() + SESSION_AGE * 1000)
  const nonce = randomBytes(16).toString('hex')
  ;(await cookies()).set(COOKIE_NAME, `${expires}.${nonce}.${sign(`${expires}.${nonce}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_AGE
  })
}
export async function clearSession() {
  ;(await cookies()).delete(COOKIE_NAME)
}
export async function verifyCredentials(email: string, password: string, address: string) {
  const db = await database()
  const attempts = db.collection('login_attempts')
  const key = createHmac('sha256', secret()).update(address).digest('hex')
  const now = new Date()
  const prior = await attempts.findOne({ _id: key as never })
  if (prior && prior.count >= 5 && prior.expiresAt > now) return false
  const [salt, hash] = (process.env.ADMIN_PASSWORD_HASH ?? '').split(':')
  const expected = hash && /^[0-9a-f]{128}$/.test(hash) ? Buffer.from(hash, 'hex') : Buffer.alloc(64)
  const actual = (await scrypt(password, salt || 'invalid', 64)) as Buffer
  const valid =
    timingSafeEqual(actual, expected) && Boolean(hash) && email.toLowerCase() === process.env.ADMIN_EMAIL?.toLowerCase()
  if (valid) {
    await attempts.deleteOne({ _id: key as never })
    return true
  }
  if (prior && prior.expiresAt <= now) await attempts.deleteOne({ _id: key as never })
  await attempts.updateOne(
    { _id: key as never },
    { $inc: { count: 1 }, $set: { expiresAt: new Date(Date.now() + 15 * 60_000) } },
    { upsert: true }
  )
  return false
}
export async function requireOwner() {
  return isAuthenticated()
}
