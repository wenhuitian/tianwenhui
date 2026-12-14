'use client'

import { useState } from 'react'
import { copy, type Locale } from '@/lib/i18n'

const IDEAS = {
  zh: [
    '把好奇心变成一条可以继续追踪的记录。',
    '先写下工具解决的场景，再收藏工具本身。',
    '给尚未完成的想法，也留一个清晰的版本。',
    '每次调好一个提示词，顺手记下它为什么有效。',
    '周末拍的照片，配一句当时在想什么。'
  ],
  en: [
    'Turn curiosity into a note you can revisit.',
    'Save the use case before saving the tool.',
    'Give unfinished thoughts a clear version too.',
    'When a prompt finally works, write down why.',
    'Pair each weekend photo with what you were thinking.'
  ]
} as const

// Each select turns the cube half a turn; the face coming round shows the next idea.
export function CuriosityCube({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const ideas = IDEAS[locale]
  const [turns, setTurns] = useState(0)
  // What the cube shows after a given number of turns.
  const shownAt = (count: number) => (count <= 0 ? '?' : ideas[(count - 1) % ideas.length])
  // The front faces the viewer after an even number of turns, the back after an odd number. Each face keeps
  // its text while it turns away, so only the hidden face changes.
  const faces = {
    front: shownAt(turns % 2 === 0 ? turns : turns - 1),
    back: turns === 0 ? ideas[0] : shownAt(turns % 2 === 1 ? turns : turns - 1)
  }
  const current = turns === 0 ? '' : shownAt(turns)

  return (
    <div className="curiosity">
      <h2>{t.curiosityTitle}</h2>
      <button
        className="curiosity-cube"
        type="button"
        onClick={() => setTurns(value => value + 1)}
        aria-label={t.curiosityHint}
      >
        <span
          className="curiosity-cube-inner"
          style={{ transform: `rotateY(${turns * 180}deg)` }}
          aria-hidden="true"
        >
          <span className={`curiosity-face${faces.front === '?' ? ' is-prompt' : ''}`}>{faces.front}</span>
          <span className="curiosity-face is-back">{faces.back}</span>
        </span>
      </button>
      <p
        className="curiosity-hint"
        aria-live="polite"
      >
        {current || t.curiosityHint}
      </p>
    </div>
  )
}
