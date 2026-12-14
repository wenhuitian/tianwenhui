'use client'

import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'

export type TrailPhoto = { src: string; focus: string }

const SPACING = 90
const MAX_VISIBLE = 12
const LIFETIME = 900
const LEAVE_DURATION = 600

// A section that leaves a trail of photos behind the pointer. Mouse and pen draw a trail as they move;
// a tap drops a few photos around the finger. Off when reduced motion is preferred.
export function PhotoTrail({
  photos,
  className = '',
  labelledBy,
  children
}: {
  photos: TrailPhoto[]
  className?: string
  labelledBy?: string
  children: ReactNode
}) {
  const layerRef = useRef<HTMLDivElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const next = useRef(0)
  const preloaded = useRef(false)

  useEffect(() => {
    const layer = layerRef.current
    return () => layer?.replaceChildren()
  }, [])

  function preload() {
    if (preloaded.current) return
    preloaded.current = true
    for (const photo of photos) new Image().src = photo.src
  }

  function spawn(x: number, y: number, scale = 1) {
    const layer = layerRef.current
    if (!layer || !photos.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const photo = photos[next.current % photos.length]
    next.current += 1
    const element = document.createElement('img')
    element.className = 'trail-photo'
    element.src = photo.src
    element.alt = ''
    element.draggable = false
    element.style.left = `${x}px`
    element.style.top = `${y}px`
    element.style.objectPosition = photo.focus
    element.style.setProperty('--rot', `${(Math.random() * 16 - 8).toFixed(1)}deg`)
    element.style.setProperty('--size', `${Math.round((150 + Math.random() * 70) * scale)}px`)
    layer.append(element)
    while (layer.childElementCount > MAX_VISIBLE) layer.firstElementChild?.remove()
    window.setTimeout(() => element.classList.add('is-leaving'), LIFETIME)
    window.setTimeout(() => element.remove(), LIFETIME + LEAVE_DURATION)
  }

  function point(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch') return
    preload()
    const current = point(event)
    const previous = last.current
    if (previous && Math.hypot(current.x - previous.x, current.y - previous.y) < SPACING) return
    last.current = current
    spawn(current.x, current.y)
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch') return
    preload()
    const { x, y } = point(event)
    spawn(x - 40, y + 10, 0.75)
    window.setTimeout(() => spawn(x + 36, y - 24, 0.75), 90)
    window.setTimeout(() => spawn(x, y + 40, 0.75), 180)
  }

  return (
    <section
      className={`photo-trail ${className}`}
      aria-labelledby={labelledBy}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerLeave={() => (last.current = null)}
    >
      <div
        ref={layerRef}
        className="photo-trail-layer"
        aria-hidden="true"
      />
      {children}
    </section>
  )
}
