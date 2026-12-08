'use client'

import { useEffect, useMemo, useState } from 'react'
import type { Locale } from '@/lib/i18n'

type Chapter = {
  id: string
  label: string
}

export function ChapterProgress({ locale }: { locale: Locale }) {
  const chapters = useMemo<Chapter[]>(
    () => [
      { id: 'home-hero', label: locale === 'zh' ? '首屏' : 'Hero' },
      { id: 'home-shelf', label: locale === 'zh' ? '档案' : 'Archive' },
      { id: 'idea-hopper', label: locale === 'zh' ? '灵感' : 'Ideas' },
      { id: 'home-contact', label: locale === 'zh' ? '联系' : 'Contact' }
    ],
    [locale]
  )
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const sections = chapters
      .map(chapter => document.getElementById(chapter.id))
      .filter((section): section is HTMLElement => Boolean(section))
    if (!sections.length) return

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((first, second) => second.intersectionRatio - first.intersectionRatio)[0]
        if (!visible) return
        const nextIndex = sections.findIndex(section => section.id === visible.target.id)
        if (nextIndex >= 0) setActiveIndex(nextIndex)
      },
      { rootMargin: '-32% 0px -54% 0px', threshold: [0.1, 0.35, 0.7] }
    )

    sections.forEach(section => observer.observe(section))
    return () => observer.disconnect()
  }, [chapters])

  return (
    <nav
      className="chapter-progress"
      aria-label={locale === 'zh' ? '首页章节' : 'Homepage chapters'}
    >
      <span className="chapter-count">
        {String(activeIndex + 1).padStart(2, '0')} / {String(chapters.length).padStart(2, '0')}
      </span>
      <div className="chapter-lines">
        {chapters.map((chapter, index) => (
          <a
            aria-label={chapter.label}
            className={index === activeIndex ? 'is-active' : ''}
            href={`#${chapter.id}`}
            key={chapter.id}
          />
        ))}
      </div>
    </nav>
  )
}
