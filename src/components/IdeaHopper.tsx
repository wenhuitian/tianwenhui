'use client'

import { useState } from 'react'
import type { Locale } from '@/lib/i18n'

const DROPS = {
  zh: [
    { type: 'IDEA', text: '把好奇心变成一条可以继续追踪的记录。' },
    { type: 'TIP', text: '先写下工具解决的场景，再收藏工具本身。' },
    { type: 'LOG', text: '给尚未完成的想法，也留一个清晰的版本。' }
  ],
  en: [
    { type: 'IDEA', text: 'Turn curiosity into a note you can revisit.' },
    { type: 'TIP', text: 'Save the use case before saving the tool.' },
    { type: 'LOG', text: 'Give unfinished thoughts a clear version too.' }
  ]
} as const

export function IdeaHopper({ locale }: { locale: Locale }) {
  const [dropIndex, setDropIndex] = useState(0)
  const [coinCount, setCoinCount] = useState(42)
  const [isBumping, setIsBumping] = useState(false)
  const [showIncrement, setShowIncrement] = useState(false)
  const drop = DROPS[locale][dropIndex]
  const label = locale === 'zh' ? '点击问号盒子，抽取一条灵感' : 'Hit the question box for an idea'

  function triggerBump() {
    if (isBumping) return
    setIsBumping(true)
    setShowIncrement(true)
    setCoinCount(value => value + 1)
    setDropIndex(value => (value + 1) % DROPS[locale].length)
    window.setTimeout(() => setIsBumping(false), 280)
    window.setTimeout(() => setShowIncrement(false), 650)
  }

  return (
    <section
      className="idea-hopper"
      aria-label={locale === 'zh' ? '灵感储物台' : 'The Idea Hopper'}
    >
      <div className="hopper-toolbar">
        <span>{locale === 'zh' ? '互动游乐场' : 'INTERACTIVE PLAYGROUND'}</span>
        <span className="coin-counter">
          COIN × {coinCount}
          {showIncrement && <span className="coin-increment">+1</span>}
        </span>
      </div>
      <div className="hopper-stage">
        <div
          className="hopper-drop"
          aria-live="polite"
        >
          <span>[{drop.type}]</span>
          <p>{drop.text}</p>
        </div>
        <button
          id="idea-hopper-trigger"
          className={`question-box${isBumping ? ' is-bumping' : ''}`}
          type="button"
          aria-label={label}
          onClick={triggerBump}
        >
          <span aria-hidden="true">?</span>
        </button>
        <p className="hopper-hint">{label}</p>
      </div>
      <div
        className="hopper-ground"
        aria-hidden="true"
      >
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
    </section>
  )
}
