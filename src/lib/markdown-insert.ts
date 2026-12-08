// Builds a Markdown image line. Brackets and line breaks in the file name would break the syntax, so they are removed.
export function markdownImage(url: string, name: string) {
  const alt = name
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[[\]\r\n\\]/g, ' ')
    .trim()
    .slice(0, 120)
  return `![${alt}](${url})`
}

// Inserts a block (such as an image) at the selection, keeping it on its own paragraph.
export function insertBlock(text: string, start: number, end: number, block: string) {
  const from = Math.max(0, Math.min(start, text.length))
  const to = Math.max(from, Math.min(end, text.length))
  const before = text.slice(0, from)
  const after = text.slice(to)
  const lead = !before ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
  const trail = !after ? '\n' : after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
  const inserted = `${lead}${block}${trail}`
  return { text: before + inserted + after, cursor: before.length + inserted.length }
}
