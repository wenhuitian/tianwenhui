// Pixel art and walking rules for the pixel buddy easter egg. Pure, so the frames and physics can be tested.

// Each frame is 12 by 16 pixels. h hair, f skin, e eye, c shirt (accent colour), p trousers, o shoes.
export const BUDDY_FRAMES = {
  idle: [
    '....hhhh....',
    '...hhhhhh...',
    '...hffffh...',
    '...ffefef...',
    '...ffffff...',
    '....ffff....',
    '...cccccc...',
    '..cccccccc..',
    '..fccccccf..',
    '..fccccccf..',
    '...cccccc...',
    '...pppppp...',
    '...pp..pp...',
    '...pp..pp...',
    '...pp..pp...',
    '..ooo..ooo..'
  ],
  walkA: [
    '....hhhh....',
    '...hhhhhh...',
    '...hffffh...',
    '...ffefef...',
    '...ffffff...',
    '....ffff....',
    '...cccccc...',
    '..cccccccc..',
    '.fcccccccc..',
    '...ccccccf..',
    '...cccccc...',
    '...pppppp...',
    '..pp....pp..',
    '..pp....pp..',
    '.pp......pp.',
    'ooo......ooo'
  ],
  walkB: [
    '....hhhh....',
    '...hhhhhh...',
    '...hffffh...',
    '...ffefef...',
    '...ffffff...',
    '....ffff....',
    '...cccccc...',
    '..cccccccc..',
    '..cccccccf..',
    '..fcccccc...',
    '...cccccc...',
    '...pppppp...',
    '....pppp....',
    '....pppp....',
    '....pp.pp...',
    '...ooo.ooo..'
  ],
  fall: [
    '....hhhh....',
    'f..hhhhhh..f',
    'f..hffffh..f',
    'cc.ffefef.cc',
    '.c.ffffff.c.',
    '.cc.ffff.cc.',
    '..cccccccc..',
    '...cccccc...',
    '...cccccc...',
    '...cccccc...',
    '...cccccc...',
    '...pppppp...',
    '..pp....pp..',
    '.pp......pp.',
    'pp........pp',
    'oo........oo'
  ],
  held: [
    '....hhhh....',
    'f..hhhhhh..f',
    'f..hffffh..f',
    'cc.ffefef.cc',
    '.c.ffffff.c.',
    '.cc.ffff.cc.',
    '..cccccccc..',
    '...cccccc...',
    '...cccccc...',
    '...cccccc...',
    '...cccccc...',
    '...pppppp...',
    '...pp..pp...',
    '...pp..pp...',
    '...pp..pp...',
    '...oo..oo...'
  ]
} as const

export type BuddyFrame = keyof typeof BUDDY_FRAMES
export const BUDDY_COLUMNS = 12
export const BUDDY_ROWS = 16

export const BUDDY_COLORS: Record<string, string> = {
  h: '#2b2118',
  f: '#f2c7a5',
  e: '#141414',
  c: 'var(--accent)',
  p: '#3a3f4b',
  o: '#1a1a1a'
}

// One rect per run of same-coloured pixels in a row, so each frame is a few dozen rects.
export function frameRects(frame: BuddyFrame) {
  const rects: { x: number; y: number; w: number; fill: string }[] = []
  BUDDY_FRAMES[frame].forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const key = row[x]
      let end = x + 1
      while (end < row.length && row[end] === key) end++
      if (key !== '.') rects.push({ x, y, w: end - x, fill: BUDDY_COLORS[key] })
      x = end
    }
  })
  return rects
}

export type Ledge = { left: number; right: number; top: number }

// The highest ledge the buddy crosses while moving from y0 down to y1 at horizontal position x.
export function landingLedge<T extends Ledge>(ledges: T[], x: number, y0: number, y1: number) {
  let best: T | null = null
  for (const ledge of ledges) {
    if (x < ledge.left || x > ledge.right) continue
    if (ledge.top < y0 - 1 || ledge.top > y1) continue
    if (!best || ledge.top < best.top) best = ledge
  }
  return best
}
