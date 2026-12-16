'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent
} from 'react'

export type CoverflowCard = {
  key: string
  href: string
  external: boolean
  cover: string
  initial: string
  tags: string[]
  title: string
  summary: string
  excerpt: string
}

type Drag = { id: number; x: number; start: number; time: number; v: number; moved: number }
type Motion = { mode: 'idle' | 'drag' | 'spring'; v: number; target: number; last: number }

const SPRING = 120
const MAX_FLICK = 3

function reducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Shortest signed distance from the current position to card i on a loop of n cards, in [-n/2, n/2).
function offsetOf(index: number, position: number, count: number) {
  return ((((index - position) % count) + count + count / 2) % count) - count / 2
}

// Where a card sits for a given offset from the centre. Translate percentages refer to the card's own width,
// so the layout scales with the card size and needs no measuring.
function cardStyle(offset: number): CSSProperties {
  const distance = Math.abs(offset)
  const sign = Math.sign(offset)
  const x = sign * (Math.min(distance, 1) * 62 + Math.max(distance - 1, 0) * 30)
  const angle = -Math.max(-1, Math.min(1, offset)) * 40
  const depth = -Math.min(distance, 4) * 140
  const opacity = distance > 3.6 ? 0 : Math.min(1, 1 - (distance - 2.6))
  return {
    transform: `translate(-50%, -50%) translateX(${x.toFixed(2)}%) translateZ(${depth.toFixed(1)}px) rotateY(${angle.toFixed(2)}deg)`,
    opacity: opacity.toFixed(3),
    zIndex: 100 - Math.round(distance * 10),
    pointerEvents: distance > 3 ? 'none' : undefined
  }
}

// A looping 3D carousel of project cards. Drag, flick, swipe sideways on a trackpad, use the arrow keys or
// the dots; selecting a side card brings it to the middle, selecting the middle card opens the project.
export function ProjectCoverflow({
  cards,
  label,
  goToLabel
}: {
  cards: CoverflowCard[]
  label: string
  goToLabel: string
}) {
  const count = cards.length
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const position = useRef(0)
  const activeRef = useRef(0)
  const motion = useRef<Motion>({ mode: 'idle', v: 0, target: 0, last: 0 })
  const drag = useRef<Drag | null>(null)
  const dragged = useRef(false)
  const raf = useRef(0)
  const frame = useRef<(now: number) => void>(() => {})

  const apply = useCallback(
    (value: number) => {
      position.current = value
      cardRefs.current.forEach((element, index) => {
        if (!element) return
        const style = cardStyle(offsetOf(index, value, count))
        element.style.transform = String(style.transform)
        element.style.opacity = String(style.opacity)
        element.style.zIndex = String(style.zIndex)
        element.style.pointerEvents = style.pointerEvents ?? ''
      })
      const next = ((Math.round(value) % count) + count) % count
      if (next !== activeRef.current) {
        activeRef.current = next
        setActive(next)
      }
    },
    [count]
  )

  const loop = useCallback(
    (now: number) => {
      const state = motion.current
      const dt = Math.min(0.05, (now - state.last) / 1000)
      state.last = now
      let value = position.current
      if (state.mode === 'spring') {
        const accel = -SPRING * (value - state.target) - 2 * Math.sqrt(SPRING) * 0.9 * state.v
        state.v += accel * dt
        value += state.v * dt
        if (Math.abs(value - state.target) < 0.001 && Math.abs(state.v) < 0.01) {
          value = state.target
          state.mode = 'idle'
        }
      }
      apply(value)
      raf.current = state.mode === 'spring' ? requestAnimationFrame(frame.current) : 0
    },
    [apply]
  )

  useEffect(() => {
    frame.current = loop
  }, [loop])

  const settle = useCallback(
    (target: number, velocity = 0) => {
      if (reducedMotion()) {
        cancelAnimationFrame(raf.current)
        raf.current = 0
        motion.current.mode = 'idle'
        apply(target)
        return
      }
      motion.current = { mode: 'spring', v: velocity, target, last: performance.now() }
      if (!raf.current) raf.current = requestAnimationFrame(frame.current)
    },
    [apply]
  )

  // Turn to card i along the shorter way round the loop.
  const goTo = useCallback(
    (index: number) => settle(position.current + offsetOf(index, position.current, count)),
    [count, settle]
  )

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // A sideways trackpad swipe moves the cards; vertical scrolling stays with the page.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let timer = 0
    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 1) return
      event.preventDefault()
      cancelAnimationFrame(raf.current)
      raf.current = 0
      motion.current.mode = 'idle'
      apply(position.current + event.deltaX / 260)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => settle(Math.round(position.current)), 120)
    }
    root.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      root.removeEventListener('wheel', onWheel)
      window.clearTimeout(timer)
    }
  }, [apply, settle])

  function cardWidth() {
    return cardRefs.current[activeRef.current]?.offsetWidth || 400
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || count < 2) return
    cancelAnimationFrame(raf.current)
    raf.current = 0
    motion.current.mode = 'drag'
    dragged.current = false
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      start: position.current,
      time: performance.now(),
      v: 0,
      moved: 0
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    const dx = event.clientX - current.x
    current.moved = Math.max(current.moved, Math.abs(dx))
    if (current.moved > 6 && !dragged.current) {
      dragged.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (!dragged.current) return
    const now = performance.now()
    const unit = cardWidth() * 0.62
    const next = current.start - dx / unit
    const dt = Math.max(0.008, (now - current.time) / 1000)
    current.v = current.v * 0.6 + ((next - position.current) / dt) * 0.4
    current.time = now
    apply(next)
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    drag.current = null
    if (!dragged.current) {
      motion.current.mode = 'idle'
      return
    }
    // Project the flick forward, then settle on the nearest card.
    const still = performance.now() - current.time > 90
    const flick = still ? 0 : Math.max(-MAX_FLICK, Math.min(MAX_FLICK, current.v * 0.28))
    settle(Math.round(position.current + flick), still ? 0 : current.v)
  }

  function onCardClick(event: MouseEvent<HTMLAnchorElement>, index: number) {
    if (dragged.current) {
      event.preventDefault()
      dragged.current = false
      return
    }
    if (index !== activeRef.current) {
      event.preventDefault()
      goTo(index)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, () => void> = {
      ArrowRight: () => goTo(activeRef.current + 1),
      ArrowLeft: () => goTo(activeRef.current - 1),
      Home: () => goTo(0),
      End: () => goTo(count - 1)
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    move()
  }

  if (!count) return null

  return (
    <div
      ref={rootRef}
      className="coverflow"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div
        className="coverflow-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDragStart={event => event.preventDefault()}
      >
        {cards.map((card, index) => {
          const isCenter = index === active
          return (
            <a
              key={card.key}
              ref={element => {
                cardRefs.current[index] = element
              }}
              className={`coverflow-card${isCenter ? ' is-center' : ''}`}
              href={card.href}
              target={card.external ? '_blank' : undefined}
              rel={card.external ? 'noopener noreferrer' : undefined}
              draggable={false}
              tabIndex={isCenter ? 0 : -1}
              aria-hidden={isCenter ? undefined : true}
              aria-roledescription="slide"
              aria-label={`${index + 1} / ${count}，${card.title}`}
              style={cardStyle(offsetOf(index, 0, count))}
              onClick={event => onCardClick(event, index)}
            >
              <span className="coverflow-cover">
                {card.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={card.cover}
                    alt=""
                    draggable={false}
                    loading={Math.abs(offsetOf(index, 0, count)) > 2 ? 'lazy' : undefined}
                  />
                ) : (
                  <span className="coverflow-initial">{card.initial}</span>
                )}
              </span>
              <span className="coverflow-body">
                {card.tags.length > 0 && (
                  <span className="coverflow-tags">
                    {card.tags.slice(0, 4).map(tag => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </span>
                )}
                <span className="coverflow-title">{card.title}</span>
                {card.summary && <span className="coverflow-summary">{card.summary}</span>}
                {card.excerpt && <span className="coverflow-excerpt">{card.excerpt}</span>}
              </span>
            </a>
          )
        })}
      </div>
      {count > 1 && (
        <div className="coverflow-dots">
          {cards.map((card, index) => (
            <button
              key={card.key}
              type="button"
              className={index === active ? 'is-active' : undefined}
              aria-label={goToLabel.replace('{n}', String(index + 1))}
              aria-current={index === active ? 'true' : undefined}
              onClick={() => goTo(index)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
