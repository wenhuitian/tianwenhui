'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { BUDDY_COLUMNS, BUDDY_ROWS, frameRects, landingLedge, type BuddyFrame, type Ledge } from '@/lib/pixel-buddy'
import { BUDDY_KEY, BUDDY_STATE_EVENT, BUDDY_TOGGLE_EVENT } from '@/lib/client-keys'
import { copy, type Locale } from '@/lib/i18n'

const SCALE = 3
const WIDTH = BUDDY_COLUMNS * SCALE
const HEIGHT = BUDDY_ROWS * SCALE
const GRAVITY = 1800
const WALK_SPEED = 46
const MAX_THROW = 1600
// Things the buddy can stand on: cards, photos and list rows across the site.
const PERCHES = [
  '.latest-card',
  '.dial-controls',
  '.curiosity',
  '.note-card',
  '.guest-note',
  '.guest-form',
  '.content-card',
  '.project-card',
  '.work-document-card',
  '.contact-list a',
  '.home-contact-links a',
  '.detail-cover',
  '.document-folder-group',
  '.wall-editor'
].join(',')

type Mode = 'stand' | 'fall' | 'held'
type Body = {
  x: number
  y: number
  vx: number
  vy: number
  dir: -1 | 1
  mode: Mode
  perch: Element | null
  offset: number
  pauseUntil: number
  floorSince: number
  grab: { dx: number; dy: number; t: number; px: number; py: number }
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

const FRAMES = {
  idle: frameRects('idle'),
  walkA: frameRects('walkA'),
  walkB: frameRects('walkB'),
  fall: frameRects('fall'),
  held: frameRects('held')
}

export function PixelBuddy({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const [visible, setVisible] = useState(false)
  const [frame, setFrame] = useState<BuddyFrame>('fall')
  const [bubble, setBubble] = useState('')
  const elementRef = useRef<HTMLDivElement>(null)
  const spriteRef = useRef<SVGSVGElement>(null)
  const body = useRef<Body | null>(null)
  const bubbleTimer = useRef(0)

  const say = useCallback((text: string, duration = 1800) => {
    window.clearTimeout(bubbleTimer.current)
    setBubble(text)
    bubbleTimer.current = window.setTimeout(() => setBubble(''), duration)
  }, [])

  const toggle = useCallback((next?: boolean) => {
    setVisible(current => {
      const value = next ?? !current
      try {
        if (value) sessionStorage.setItem(BUDDY_KEY, '1')
        else sessionStorage.removeItem(BUDDY_KEY)
      } catch {
        /* Storage unavailable: the buddy just won't come back after a reload. */
      }
      return value
    })
  }, [])

  // Restore after a reload, and listen for the P key and the footer button.
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      try {
        if (sessionStorage.getItem(BUDDY_KEY) === '1') setVisible(true)
      } catch {
        /* Storage unavailable. */
      }
    })
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'p' || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target))
        return
      toggle()
    }
    const onToggle = () => toggle()
    window.addEventListener('keydown', onKey)
    window.addEventListener(BUDDY_TOGGLE_EVENT, onToggle)
    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(BUDDY_TOGGLE_EVENT, onToggle)
    }
  }, [toggle])

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(BUDDY_STATE_EVENT, { detail: visible }))
  }, [visible])

  // The physics loop. Positions are viewport pixels; y is the line under the buddy's feet.
  useEffect(() => {
    if (!visible) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const header = () => document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0
    body.current = {
      x: window.innerWidth * (0.35 + Math.random() * 0.3),
      y: header() + HEIGHT,
      vx: 0,
      vy: 0,
      dir: Math.random() < 0.5 ? -1 : 1,
      mode: 'fall',
      perch: null,
      offset: 0,
      pauseUntil: 0,
      floorSince: performance.now(),
      grab: { dx: 0, dy: 0, t: 0, px: 0, py: 0 }
    }
    const hello = window.setTimeout(() => say(t.buddyHello), 150)
    const hint = window.setTimeout(() => say(t.buddyHint, 2400), 2600)
    let last = performance.now()
    let shownFrame: BuddyFrame = 'fall'
    let raf = 0

    function ledges(top: number): (Ledge & { element: Element })[] {
      const floor = window.innerHeight
      return Array.from(document.querySelectorAll(PERCHES)).flatMap(element => {
        const box = element.getBoundingClientRect()
        if (box.width < WIDTH * 1.5 || box.top < top + HEIGHT * 0.5 || box.top > floor - 4) return []
        return [{ left: box.left + 6, right: box.right - 6, top: box.top, element }]
      })
    }

    function show(next: BuddyFrame) {
      if (next !== shownFrame) {
        shownFrame = next
        setFrame(next)
      }
    }

    function land(state: Body, ledge: (Ledge & { element: Element }) | null, floor: number, now: number) {
      if (state.vy > 1100) say(t.buddyOuch, 1200)
      state.mode = 'stand'
      state.vx = 0
      state.vy = 0
      state.pauseUntil = now + 500
      if (ledge) {
        state.perch = ledge.element
        state.offset = state.x - ledge.left + 6
        state.y = ledge.top
      } else {
        state.perch = null
        state.y = floor
        state.floorSince = now
      }
    }

    function hop(state: Body, list: Ledge[], now: number) {
      const target = list
        .filter(ledge => ledge.top < state.y - 40 && Math.abs((ledge.left + ledge.right) / 2 - state.x) < 420)
        .sort((first, second) => second.top - first.top)[0]
      state.floorSince = now
      if (!target) return
      const height = state.y - target.top + 24
      const up = Math.sqrt(2 * GRAVITY * height)
      const down = Math.sqrt(Math.max(0, up * up - 2 * GRAVITY * (state.y - target.top)))
      const duration = (up + down) / GRAVITY
      const goal = Math.min(target.right - 10, Math.max(target.left + 10, state.x))
      const aim = goal === state.x ? (target.left + target.right) / 2 : goal
      state.mode = 'fall'
      state.perch = null
      state.vy = -up
      state.vx = (aim - state.x) / duration
      state.dir = state.vx < 0 ? -1 : 1
    }

    function step(now: number) {
      const state = body.current
      const element = elementRef.current
      if (!state || !element) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const width = window.innerWidth
      const floor = window.innerHeight - 2
      const top = header()

      if (state.mode === 'stand') {
        if (state.perch) {
          const box = state.perch.getBoundingClientRect()
          // The perch scrolled away or disappeared: drop from where the buddy was.
          if (!state.perch.isConnected || box.top < top + 4 || box.top > floor) {
            state.perch = null
            state.mode = 'fall'
            state.y = Math.min(floor, Math.max(top + HEIGHT, state.y))
          } else {
            state.y = box.top
            state.x = box.left + state.offset
            if (!calm && now > state.pauseUntil) {
              state.offset += state.dir * WALK_SPEED * dt
              if (state.offset < 2 || state.offset > box.width - 2) {
                state.mode = 'fall'
                state.perch = null
                state.vx = state.dir * WALK_SPEED * 1.5
              }
            }
          }
        } else {
          state.y = floor
          if (!calm && now > state.pauseUntil) {
            state.x += state.dir * WALK_SPEED * dt
            if (state.x < 14) state.dir = 1
            if (state.x > width - 14) state.dir = -1
            if (now - state.floorSince > 5000) hop(state, ledges(top), now)
          }
        }
        if (state.mode === 'stand' && !calm && now > state.pauseUntil) {
          // Now and then stop to look around, or turn back.
          const roll = Math.random()
          if (roll < 0.25 * dt) state.pauseUntil = now + 900 + Math.random() * 1600
          else if (roll < 0.45 * dt) state.dir = state.dir === 1 ? -1 : 1
        }
        show(now < state.pauseUntil || calm ? 'idle' : Math.floor(now / 180) % 2 ? 'walkA' : 'walkB')
      } else if (state.mode === 'fall') {
        let nextY = state.y + (state.vy + GRAVITY * dt * 0.5) * dt
        state.vy += GRAVITY * dt
        state.x += state.vx * dt
        state.vx *= 1 - Math.min(1, 0.8 * dt)
        if (state.x < 12 || state.x > width - 12) {
          state.x = Math.min(width - 12, Math.max(12, state.x))
          state.vx = -state.vx * 0.5
        }
        // Bump into the header instead of flying off the top of the screen.
        if (nextY - HEIGHT < top) {
          nextY = top + HEIGHT
          state.vy = Math.max(0, state.vy)
        }
        const list = state.vy > 0 ? ledges(top) : []
        const ledge = state.vy > 0 ? landingLedge(list, state.x, state.y, nextY) : null
        if (ledge) land(state, ledge, floor, now)
        else if (nextY >= floor) land(state, null, floor, now)
        else state.y = nextY
        show('fall')
      } else show('held')

      element.style.transform = `translate3d(${(state.x - WIDTH / 2).toFixed(1)}px, ${(state.y - HEIGHT).toFixed(1)}px, 0)`
      spriteRef.current?.style.setProperty('--dir', String(state.dir))
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(hello)
      window.clearTimeout(hint)
    }
  }, [visible, say, t])

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const state = body.current
    if (!state || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    state.mode = 'held'
    state.perch = null
    state.vx = 0
    state.vy = 0
    state.grab = {
      dx: state.x - event.clientX,
      dy: state.y - event.clientY,
      t: performance.now(),
      px: event.clientX,
      py: event.clientY
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = body.current
    if (!state || state.mode !== 'held') return
    const now = performance.now()
    const dt = Math.max(0.008, (now - state.grab.t) / 1000)
    // Smoothed pointer velocity, used for the throw.
    state.vx = state.vx * 0.6 + ((event.clientX - state.grab.px) / dt) * 0.4
    state.vy = state.vy * 0.6 + ((event.clientY - state.grab.py) / dt) * 0.4
    state.grab = { ...state.grab, t: now, px: event.clientX, py: event.clientY }
    state.x = event.clientX + state.grab.dx
    state.y = event.clientY + state.grab.dy
    if (Math.abs(state.vx) > 30) state.dir = state.vx < 0 ? -1 : 1
  }

  function onPointerUp() {
    const state = body.current
    if (!state || state.mode !== 'held') return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    state.vx = calm ? 0 : Math.max(-MAX_THROW, Math.min(MAX_THROW, state.vx))
    state.vy = calm ? 0 : Math.max(-MAX_THROW, Math.min(MAX_THROW, state.vy))
    state.mode = 'fall'
    if (Math.hypot(state.vx, state.vy) > 700) say(t.buddyWhee, 1200)
  }

  if (!visible) return null

  return (
    <div
      ref={elementRef}
      className="pixel-buddy"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      title={t.buddyTitle}
    >
      {bubble && (
        <span
          className="pixel-buddy-bubble"
          role="status"
        >
          {bubble}
        </span>
      )}
      <svg
        ref={spriteRef}
        className="pixel-buddy-sprite"
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${BUDDY_COLUMNS} ${BUDDY_ROWS}`}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {FRAMES[frame].map(rect => (
          <rect
            key={`${rect.x}-${rect.y}`}
            x={rect.x}
            y={rect.y}
            width={rect.w}
            height={1}
            style={{ fill: rect.fill }}
          />
        ))}
      </svg>
    </div>
  )
}
