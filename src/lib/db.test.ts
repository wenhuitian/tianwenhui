import { describe, expect, it } from 'vitest'
import { entryVisibilityFilter } from './db'

describe('entry visibility', () => {
  it('defaults to published entries', () => {
    expect(entryVisibilityFilter({})).toEqual({ status: 'published' })
  })
  it('isolates private entries', () => {
    expect(entryVisibilityFilter({ privateOnly: true })).toEqual({ status: 'private' })
  })
  it('requires explicit owner mode to include drafts', () => {
    expect(entryVisibilityFilter({ all: true })).toEqual({})
  })
})
