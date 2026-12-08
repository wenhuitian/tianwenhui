import { describe, expect, it } from 'vitest'
import { insertBlock, markdownImage } from './markdown-insert'

describe('markdownImage', () => {
  it('uses the file name without its extension as alt text', () => {
    expect(markdownImage('https://res.cloudinary.com/demo/a.webp', 'Beach day.JPG')).toBe(
      '![Beach day](https://res.cloudinary.com/demo/a.webp)'
    )
  })

  it('removes characters that would break the Markdown syntax', () => {
    expect(markdownImage('https://x.test/a.png', 'a]b[c\nd.png')).toBe('![a b c d](https://x.test/a.png)')
  })
})

describe('insertBlock', () => {
  it('inserts into an empty body', () => {
    expect(insertBlock('', 0, 0, '![a](u)')).toEqual({ text: '![a](u)\n', cursor: 8 })
  })

  it('puts the block on its own paragraph in the middle of a line', () => {
    const result = insertBlock('Hello world', 5, 5, '![a](u)')
    expect(result.text).toBe('Hello\n\n![a](u)\n\n world')
    expect(result.text.slice(0, result.cursor)).toBe('Hello\n\n![a](u)\n\n')
  })

  it('does not add extra blank lines when they already exist', () => {
    expect(insertBlock('One\n\nTwo', 5, 5, '![a](u)').text).toBe('One\n\n![a](u)\n\nTwo')
  })

  it('replaces the selected text', () => {
    expect(insertBlock('Keep REPLACE keep', 5, 12, 'X').text).toBe('Keep \n\nX\n\n keep')
  })

  it('clamps an out-of-range selection', () => {
    expect(insertBlock('Hi', 10, 20, 'X').text).toBe('Hi\n\nX\n')
  })
})
