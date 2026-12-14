'use client'

import Link from 'next/link'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent
} from 'react'
import { ChevronLeft, ChevronRight, RotateCw } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'
import type { MonthSlot } from '@/lib/month-dial'

type Mode = 'idle' | 'drag' | 'inertia' | 'spring' | 'tween'
type Motion = {
  mode: Mode
  v: number
  target: number
  last: number
  tween: { from: number; to: number; start: number; duration: number }
}
type Drag = {
  id: number
  angle: number
  time: number
  x: number
  y: number
  moved: number
  month: number | null
  touch: boolean
}

const MAX_SPEED = 1440
const FRICTION = 3.2
const SPRING = 170
const INTRO_DURATION = 1500

// Rounded, because Math.sin can differ in the last digits between Node and the browser,
// which would make the server HTML and the first client render disagree.
const round = (value: number) => Math.round(value * 1000) / 1000
const TICKS = Array.from({ length: 60 }, (_, index) => {
  const angle = (index * 6 * Math.PI) / 180
  const inner = index % 5 === 0 ? 87 : 89.5
  return {
    key: index,
    major: index % 5 === 0,
    x1: round(100 + inner * Math.sin(angle)),
    y1: round(100 - inner * Math.cos(angle)),
    x2: round(100 + 93.5 * Math.sin(angle)),
    y2: round(100 - 93.5 * Math.cos(angle))
  }
})

function reducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

// A dial with one photo per month. Turning it brings a month under the pointer at the top; the photos ride
// around the ring. Drag, flick, click a photo, use the buttons, arrow keys or a sideways trackpad swipe.
export function MonthDial({ locale, months }: { locale: Locale; months: MonthSlot[] }) {
  const t = copy[locale]
  const count = months.length
  const step = 360 / count
  const newest = count - 1
  const [initialRotation] = useState(-newest * step)
  const [index, setIndex] = useState(newest)
  const [direction, setDirection] = useState<1 | -1>(1)
  const rootRef = useRef<HTMLDivElement>(null)
  const notchRef = useRef<HTMLSpanElement>(null)
  const rotation = useRef(initialRotation)
  const indexRef = useRef(newest)
  const raf = useRef(0)
  // The frame callback schedules itself through this ref, so it always runs the latest version.
  const frame = useRef<(now: number) => void>(() => {})
  const quiet = useRef(false)
  const drag = useRef<Drag | null>(null)
  const motion = useRef<Motion>({
    mode: 'idle',
    v: 0,
    target: 0,
    last: 0,
    tween: { from: 0, to: 0, start: 0, duration: 0 }
  })
  const slot = months[index]

  const indexFor = useCallback(
    (angle: number) => (((Math.round(-angle / step) % count) + count) % count) as number,
    [count, step]
  )

  const tick = useCallback((touch: boolean) => {
    const notch = notchRef.current
    if (notch) {
      notch.classList.remove('is-tick')
      void notch.offsetWidth
      notch.classList.add('is-tick')
    }
    if (touch) navigator.vibrate?.(5)
  }, [])

  const apply = useCallback(
    (angle: number) => {
      rotation.current = angle
      rootRef.current?.style.setProperty('--rot', `${angle.toFixed(2)}deg`)
      if (quiet.current) return
      const next = indexFor(angle)
      if (next === indexRef.current) return
      const delta = (next - indexRef.current + count) % count
      indexRef.current = next
      setDirection(delta <= count / 2 ? 1 : -1)
      setIndex(next)
      tick(Boolean(drag.current?.touch))
    },
    [count, indexFor, tick]
  )

  const loop = useCallback(
    (now: number) => {
      const state = motion.current
      const dt = Math.min(0.05, (now - state.last) / 1000)
      state.last = now
      let angle = rotation.current
      if (state.mode === 'inertia') {
        angle += state.v * dt
        state.v *= Math.exp(-FRICTION * dt)
        if (Math.abs(state.v) < 70) {
          state.mode = 'spring'
          state.target = Math.round(angle / step) * step
        }
      } else if (state.mode === 'spring') {
        // Slightly under-damped, so the dial settles into a notch with a small give.
        const accel = -SPRING * (angle - state.target) - 2 * Math.sqrt(SPRING) * 0.82 * state.v
        state.v += accel * dt
        angle += state.v * dt
        if (Math.abs(angle - state.target) < 0.04 && Math.abs(state.v) < 1) {
          angle = state.target
          state.mode = 'idle'
        }
      } else if (state.mode === 'tween') {
        const progress = Math.min(1, (now - state.tween.start) / state.tween.duration)
        const eased = 1 - Math.pow(1 - progress, 4)
        angle = state.tween.from + (state.tween.to - state.tween.from) * eased
        if (progress >= 1) {
          angle = state.tween.to
          state.mode = 'idle'
          quiet.current = false
        }
      }
      apply(angle)
      raf.current = state.mode === 'idle' || state.mode === 'drag' ? 0 : requestAnimationFrame(frame.current)
    },
    [apply, step]
  )

  useEffect(() => {
    frame.current = loop
  }, [loop])

  const run = useCallback(() => {
    if (raf.current) return
    motion.current.last = performance.now()
    raf.current = requestAnimationFrame(frame.current)
  }, [])

  const halt = useCallback(() => {
    cancelAnimationFrame(raf.current)
    raf.current = 0
  }, [])

  // Turn to a month along the shorter way round.
  const goTo = useCallback(
    (month: number) => {
      const base = -month * step
      const target = base + 360 * Math.round((rotation.current - base) / 360)
      quiet.current = false
      if (reducedMotion()) {
        halt()
        motion.current.mode = 'idle'
        apply(target)
        return
      }
      motion.current.mode = 'spring'
      motion.current.target = target
      run()
    },
    [apply, halt, run, step]
  )

  const turn = useCallback((offset: number) => goTo((indexRef.current + offset + count) % count), [count, goTo])

  // Spin into place the first time the dial scrolls into view.
  useEffect(() => {
    const root = rootRef.current
    if (!root || reducedMotion()) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        if (motion.current.mode !== 'idle') return
        const to = rotation.current
        quiet.current = true
        motion.current.mode = 'tween'
        motion.current.tween = { from: to + 360 + step * 2, to, start: performance.now(), duration: INTRO_DURATION }
        run()
      },
      { threshold: 0.35 }
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [run, step])

  // A sideways trackpad swipe turns the dial; vertical scrolling stays with the page.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let timer = 0
    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 1) return
      event.preventDefault()
      halt()
      quiet.current = false
      motion.current.mode = 'drag'
      apply(rotation.current - event.deltaX * 0.3)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => goTo(indexRef.current), 140)
    }
    root.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      root.removeEventListener('wheel', onWheel)
      window.clearTimeout(timer)
    }
  }, [apply, goTo, halt])

  useEffect(() => halt, [halt])

  function angleOf(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const dx = event.clientX - (box.left + box.width / 2)
    const dy = event.clientY - (box.top + box.height / 2)
    return Math.hypot(dx, dy) < 18 ? null : (Math.atan2(dy, dx) * 180) / Math.PI
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    const angle = angleOf(event)
    if (angle === null) return
    event.currentTarget.setPointerCapture(event.pointerId)
    halt()
    quiet.current = false
    motion.current.mode = 'drag'
    motion.current.v = 0
    const month = (event.target as Element).closest('[data-month]')?.getAttribute('data-month')
    drag.current = {
      id: event.pointerId,
      angle,
      time: performance.now(),
      x: event.clientX,
      y: event.clientY,
      moved: 0,
      month: month ? Number(month) : null,
      touch: event.pointerType === 'touch'
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    const angle = angleOf(event)
    if (angle === null) return
    const now = performance.now()
    const delta = ((angle - current.angle + 540) % 360) - 180
    const dt = Math.max(0.008, (now - current.time) / 1000)
    motion.current.v = motion.current.v * 0.65 + (delta / dt) * 0.35
    current.moved += Math.hypot(event.clientX - current.x, event.clientY - current.y)
    current.angle = angle
    current.time = now
    current.x = event.clientX
    current.y = event.clientY
    apply(rotation.current + delta)
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    drag.current = null
    if (current.moved < 6 && current.month !== null) return goTo(current.month)
    const still = performance.now() - current.time > 90
    if (reducedMotion() || still) return goTo(indexRef.current)
    motion.current.v = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, motion.current.v))
    motion.current.mode = 'inertia'
    run()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, () => void> = {
      ArrowRight: () => turn(1),
      ArrowUp: () => turn(1),
      ArrowLeft: () => turn(-1),
      ArrowDown: () => turn(-1),
      PageUp: () => turn(3),
      PageDown: () => turn(-3),
      Home: () => goTo(0),
      End: () => goTo(newest)
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    move()
  }

  if (!slot) return null

  return (
    <div className="month-dial">
      <div className="dial-copy">
        <h2>{t.filmTitle}</h2>
        <p className="section-intro">{t.dialIntro}</p>
        <div
          className="dial-month"
          key={`month-${slot.key}`}
          data-dir={direction}
        >
          <span className="dial-month-name">{slot.label}</span>
          <span className="dial-month-year">
            {slot.year}
            {index === newest && <em>{t.dialThisMonth}</em>}
          </span>
        </div>
        <div
          className="dial-story"
          key={`story-${slot.key}`}
          data-dir={direction}
          aria-live="polite"
        >
          <p className="dial-story-meta">{slot.isPlaceholder ? t.dialEmptyMonth : slot.date}</p>
          <h3>{slot.href ? <Link href={slot.href}>{slot.title}</Link> : slot.title}</h3>
          {slot.summary && <p className="dial-story-summary">{slot.summary}</p>}
          {slot.isPlaceholder && slot.credit && (
            <p className="dial-story-credit">
              {t.wallDefaults}，{slot.credit}
            </p>
          )}
          {slot.href && (
            <Link
              className="text-link"
              href={slot.href}
            >
              {t.filmRead}
            </Link>
          )}
        </div>
        <div className="dial-controls">
          <button
            className="icon-button"
            type="button"
            aria-label={t.dialPrev}
            title={t.dialPrev}
            onClick={() => turn(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="dial-position">
            {index + 1} / {count}
          </span>
          <button
            className="icon-button"
            type="button"
            aria-label={t.dialNext}
            title={t.dialNext}
            onClick={() => turn(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="dial-stage">
        <div
          ref={rootRef}
          className="dial"
          role="slider"
          tabIndex={0}
          aria-label={t.dialLabel}
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={index + 1}
          aria-valuetext={`${slot.fullLabel}，${slot.title}`}
          style={{ '--rot': `${initialRotation}deg` } as CSSProperties}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <div
            className="dial-ring"
            aria-hidden="true"
          >
            <svg
              className="dial-ticks"
              viewBox="0 0 200 200"
            >
              {TICKS.map(item => (
                <line
                  key={item.key}
                  className={item.major ? 'is-major' : undefined}
                  x1={item.x1}
                  y1={item.y1}
                  x2={item.x2}
                  y2={item.y2}
                />
              ))}
            </svg>
            <span
              className="dial-seam"
              style={{ '--a': `${(count - 0.5) * step}deg` } as CSSProperties}
            />
            {months.map((month, position) => (
              <div
                key={month.key}
                className={`dial-slot${position === index ? ' is-current' : ''}${month.isPlaceholder ? ' is-placeholder' : ''}`}
                data-month={position}
                style={{ '--a': `${position * step}deg` } as CSSProperties}
              >
                <span className="dial-thumb">
                  {/* Owner photos come from several hosts; next/image's allowlist does not fit here. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={month.src}
                    alt=""
                    draggable={false}
                    loading="lazy"
                    style={{ objectPosition: month.focus }}
                  />
                </span>
              </div>
            ))}
            {months.map((month, position) => (
              <span
                key={`label-${month.key}`}
                className={`dial-label${position === index ? ' is-current' : ''}`}
                style={{ '--a': `${position * step}deg` } as CSSProperties}
              >
                {month.label}
              </span>
            ))}
          </div>
          <div
            className="dial-hub"
            aria-hidden="true"
          >
            {months.map((month, position) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={month.key}
                className={position === index ? 'is-current' : undefined}
                src={month.src}
                alt=""
                draggable={false}
                style={{ objectPosition: month.focus }}
              />
            ))}
            <span className="dial-hub-label">{slot.fullLabel}</span>
          </div>
          <span
            ref={notchRef}
            className="dial-notch"
            aria-hidden="true"
          />
        </div>
        <p className="dial-hint">
          <RotateCw
            size={14}
            aria-hidden="true"
          />
          <span className="dial-hint-pointer">{t.dialHint}</span>
          <span className="dial-hint-touch">{t.dialHintTouch}</span>
        </p>
      </div>
    </div>
  )
}
