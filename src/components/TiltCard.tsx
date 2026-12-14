'use client'

import { useRef, type PointerEvent, type ReactNode } from 'react'

// Tilts its child toward the pointer. Mouse and pen only, and off when reduced motion is preferred.
export function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)

  function move(event: PointerEvent<HTMLDivElement>) {
    const element = ref.current
    if (!element || event.pointerType === 'touch' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = element.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width - 0.5
    const y = (event.clientY - box.top) / box.height - 0.5
    element.style.setProperty('--tilt-x', `${(-y * 10).toFixed(2)}deg`)
    element.style.setProperty('--tilt-y', `${(x * 12).toFixed(2)}deg`)
  }

  function reset() {
    ref.current?.style.setProperty('--tilt-x', '0deg')
    ref.current?.style.setProperty('--tilt-y', '0deg')
  }

  return (
    <div
      ref={ref}
      className={`tilt-card ${className}`}
      onPointerMove={move}
      onPointerLeave={reset}
    >
      <div className="tilt-card-inner">{children}</div>
    </div>
  )
}
