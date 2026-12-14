'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { INTRO_REPLAY_EVENT, INTRO_REPLAY_KEY, INTRO_SEEN_KEY } from '@/lib/client-keys'
import { copy, type Locale } from '@/lib/i18n'
import { WALL_LAYOUTS, scatterVector, type WallCell, type WallPhoto } from '@/lib/photo-wall'

// The whole 3-second sequence is CSS keyframes (see .photo-intro in globals.css), so it starts with the
// first paint instead of waiting for hydration. This component only skips, replays and removes the layer.
const DURATION = 3000
const SKIP_DURATION = 260

function area(cell: WallCell | undefined) {
  return cell ? `${cell.y} / ${cell.x} / span ${cell.h} / span ${cell.w}` : 'auto'
}

// Deterministic per-tile motion, so server and client render the same styles.
function tileStyle(index: number, photo: WallPhoto): CSSProperties {
  const desktop = WALL_LAYOUTS.desktop.cells[index]
  const tablet = WALL_LAYOUTS.tablet.cells[index]
  const mobile = WALL_LAYOUTS.mobile.cells[index]
  const vector = scatterVector(desktop, WALL_LAYOUTS.desktop)
  const sign = index % 2 ? 1 : -1
  return {
    '--area-d': area(desktop),
    '--area-t': area(tablet),
    '--area-m': area(mobile),
    '--display-t': tablet ? 'block' : 'none',
    '--display-m': mobile ? 'block' : 'none',
    '--sx': vector.x.toFixed(3),
    '--sy': vector.y.toFixed(3),
    '--rx': `${sign * (18 + ((index * 7) % 22))}deg`,
    '--ry': `${-sign * (14 + ((index * 11) % 26))}deg`,
    '--delay': `${Math.round(vector.distance * 360)}ms`,
    '--out-delay': `${Math.round((1 - vector.distance) * 140)}ms`,
    '--focus': `${photo.focusX}% ${photo.focusY}%`,
    backgroundColor: photo.color
  } as CSSProperties
}

type Phase = 'playing' | 'skipping' | 'done'

export function PhotoWallIntro({ locale, photos }: { locale: Locale; photos: WallPhoto[] }) {
  const t = copy[locale]
  const [phase, setPhase] = useState<Phase>('playing')
  // Changing the key remounts the layer, which restarts every CSS animation for a replay.
  const [run, setRun] = useState(0)
  const timers = useRef<number[]>([])
  const tiles = photos.slice(0, WALL_LAYOUTS.desktop.cells.length)

  const clearTimers = () => {
    timers.current.forEach(window.clearTimeout)
    timers.current = []
  }

  const finish = useCallback(() => {
    clearTimers()
    document.documentElement.dataset.intro = 'skip'
    document.documentElement.classList.remove('intro-lock')
    setPhase('done')
  }, [])

  // elapsed: how far the CSS animation already ran, for the first play that started before hydration.
  // restart remounts the layer so the CSS animations run again from the start.
  const play = useCallback(
    ({ elapsed = 0, restart = false }: { elapsed?: number; restart?: boolean } = {}) => {
      clearTimers()
      if (restart) setRun(value => value + 1)
      try {
        sessionStorage.setItem(INTRO_SEEN_KEY, '1')
      } catch {
        /* Without storage the wall plays on every visit to the homepage. */
      }
      document.documentElement.dataset.intro = 'play'
      document.documentElement.classList.add('intro-lock')
      setPhase('playing')
      timers.current.push(window.setTimeout(finish, Math.max(0, DURATION - elapsed) + 60))
    },
    [finish]
  )

  const skip = useCallback(() => {
    clearTimers()
    setPhase('skipping')
    timers.current.push(window.setTimeout(finish, SKIP_DURATION))
  }, [finish])

  // Decide whether this mount plays. Until then the boot script's data-intro attribute already shows or hides
  // the layer, so waiting one frame changes nothing on screen.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      let replay = false
      try {
        replay = sessionStorage.getItem(INTRO_REPLAY_KEY) === '1'
        sessionStorage.removeItem(INTRO_REPLAY_KEY)
      } catch {
        /* Storage unavailable. */
      }
      if (replay) play({ restart: true })
      else if (document.documentElement.dataset.intro === 'play') {
        // On a full page load the animation started with the first paint, roughly when navigation began.
        const loadedHere = performance.getEntriesByType('navigation').length > 0 && performance.now() < DURATION
        play({ elapsed: loadedHere ? performance.now() : 0 })
      } else finish()
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimers()
    }
  }, [finish, play])

  useEffect(() => {
    function onReplay() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      play({ restart: true })
    }
    window.addEventListener(INTRO_REPLAY_EVENT, onReplay)
    return () => window.removeEventListener(INTRO_REPLAY_EVENT, onReplay)
  }, [play])

  useEffect(() => {
    if (phase !== 'playing') return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') skip()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, skip])

  if (phase === 'done') return null

  return (
    <div
      key={run}
      className={`photo-intro${phase === 'skipping' ? ' is-skipping' : ''}`}
    >
      <div
        className="photo-intro-stage"
        aria-hidden="true"
      >
        <div className="photo-intro-plane">
          {tiles.map((photo, index) => (
            <figure
              className="photo-intro-tile"
              key={photo.key}
              style={tileStyle(index, photo)}
            >
              {/* Built-in and owner photos come from several hosts; next/image's allowlist does not fit. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={index < 3 ? photo.srcLarge : photo.src}
                alt=""
                decoding="async"
                fetchPriority={index < 4 ? 'high' : 'auto'}
              />
            </figure>
          ))}
        </div>
      </div>
      <button
        className="photo-intro-skip"
        type="button"
        onClick={skip}
      >
        {t.introSkip}
      </button>
    </div>
  )
}
