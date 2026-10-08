import { describe, expect, it } from 'vitest'
import { randomUUID, scryptSync } from 'node:crypto'
import { verifyCredentials } from './auth'
import { ensureIndexes, getEntry, listEntries, saveEntry } from './db'
import type { EntryInput } from './schema'

describe.skipIf(!process.env.TEST_MONGODB_URI)('MongoDB content visibility', () => {
  const base: EntryInput = {
    kind: 'tool',
    status: 'draft',
    slug: `visibility-check-${randomUUID().slice(0, 8)}`,
    title: { zh: '测试记录' },
    summary: { zh: '仅限隔离测试数据库' },
    body: { zh: '正文' },
    tags: ['test'],
    cover: '',
    featured: false
  }

  it('never returns drafts or private notes from public queries', async () => {
    process.env.MONGODB_URI = process.env.TEST_MONGODB_URI
    process.env.MONGODB_DB = 'personal_archive_integration'
    await ensureIndexes()
    await saveEntry(base)
    expect(await getEntry(base.slug)).toBeNull()
    expect((await listEntries()).map(item => item.slug)).not.toContain(base.slug)

    const draft = await getEntry(base.slug, true)
    expect(draft?.status).toBe('draft')
    await saveEntry({ ...base, status: 'private' }, draft?.id)
    expect(await getEntry(base.slug)).toBeNull()
    expect((await listEntries({ privateOnly: true })).map(item => item.slug)).toContain(base.slug)

    await saveEntry({ ...base, status: 'published' }, draft?.id)
    expect((await getEntry(base.slug))?.status).toBe('published')
    expect((await listEntries({ privateOnly: true })).map(item => item.slug)).not.toContain(base.slug)
  })

  it('limits repeated invalid login attempts for the same address', async () => {
    process.env.MONGODB_URI = process.env.TEST_MONGODB_URI
    process.env.MONGODB_DB = 'personal_archive_integration'
    process.env.SESSION_SECRET = 'integration-test-secret-at-least-32-characters'
    process.env.ADMIN_EMAIL = 'owner@example.test'
    process.env.ADMIN_PASSWORD_HASH = `test-salt:${scryptSync('test-password', 'test-salt', 64).toString('hex')}`
    const address = randomUUID()
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(await verifyCredentials('owner@example.test', 'wrong', address)).toBe(false)
    }
    expect(await verifyCredentials('owner@example.test', 'test-password', address)).toBe(false)
    expect(await verifyCredentials('owner@example.test', 'test-password', randomUUID())).toBe(true)
  })
})
