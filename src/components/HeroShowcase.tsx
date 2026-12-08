'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { copy, localize, type Locale } from '@/lib/i18n'
import type { HeroSlide } from '@/lib/schema'

export type HeroActivity = {
  id: string
  date: string
  type: string
  title: string
  summary: string
}

const FALLBACK_SLIDE: HeroSlide = {
  id: 'default-workspace',
  imageUrl: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=2200&q=88',
  mobileImageUrl: '',
  title: { zh: '工作空间', en: 'Workspace' },
  location: '',
  date: '',
  focusX: 50,
  focusY: 50,
  overlay: 0.62,
  enabled: true
}

export function HeroShowcase({
  locale,
  slides,
  activities,
  name,
  headline,
  bio,
  projectCount,
  noteCount,
  fieldCount
}: {
  locale: Locale
  slides: HeroSlide[]
  activities: HeroActivity[]
  name: string
  headline: string
  bio: string
  projectCount: number
  noteCount: number
  fieldCount: number
}) {
  const t = copy[locale]
  const enabledSlides = useMemo(() => {
    const available = slides.filter(slide => slide.enabled && slide.imageUrl)
    return available.length ? available : [FALLBACK_SLIDE]
  }, [slides])
  const [requestedIndex, setRequestedIndex] = useState(0)
  const [isPaused, setPaused] = useState(false)
  const activeIndex = requestedIndex % enabledSlides.length
  const activeSlide = enabledSlides[activeIndex] ?? enabledSlides[0]

  useEffect(() => {
    if (enabledSlides.length < 2 || isPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setRequestedIndex(index => (index + 1) % enabledSlides.length), 7500)
    return () => window.clearInterval(timer)
  }, [enabledSlides.length, isPaused])

  useEffect(() => {
    function handleVisibility() {
      setPaused(document.hidden)
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  function changeSlide(offset: -1 | 1) {
    setRequestedIndex(index => (index + offset + enabledSlides.length) % enabledSlides.length)
  }

  return (
    <section
      id="home-hero"
      className="home-hero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="hero-backgrounds"
        aria-hidden="true"
      >
        {enabledSlides.map((slide, index) => (
          <div
            className={`hero-background${index === activeIndex ? ' is-active' : ''}`}
            key={slide.id}
            style={
              {
                '--hero-image': `url("${slide.imageUrl}")`,
                '--hero-mobile-image': `url("${slide.mobileImageUrl || slide.imageUrl}")`,
                '--hero-focus': `${slide.focusX}% ${slide.focusY}%`,
                '--hero-overlay': slide.overlay
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div
        className="hero-vignette"
        aria-hidden="true"
      />
      <div className="hero-layout">
        <div className="hero-identity">
          <span className="hero-kicker">
            <i /> {headline || t.eyebrow}
          </span>
          <h1>{name || t.noProfile}</h1>
          <p className="hero-role">{headline || t.intro}</p>
          <p className="hero-copy">{bio || t.introNote}</p>
          <div className="hero-actions">
            <Link
              className="button-primary"
              href={`/${locale}/work`}
            >
              {t.viewWork}
              <ArrowUpRight size={16} />
            </Link>
            <Link
              className="button-ghost"
              href={`/${locale}/about`}
            >
              {t.about}
            </Link>
          </div>
          <a
            className="hero-next"
            href="#home-shelf"
          >
            <span>{t.nextSection}</span>
            <ArrowDown size={14} />
          </a>
          <dl className="hero-stats">
            <div>
              <dt>{t.projects}</dt>
              <dd>{String(projectCount).padStart(2, '0')}</dd>
            </div>
            <div>
              <dt>{t.entries}</dt>
              <dd>{String(noteCount).padStart(2, '0')}</dd>
            </div>
            <div>
              <dt>{t.exploration}</dt>
              <dd>{String(fieldCount).padStart(2, '0')}</dd>
            </div>
          </dl>
        </div>
        <aside className="activity-panel">
          <header>
            <span>{t.recentActivity}</span>
            <span className="live-state">
              <i /> {t.live}
            </span>
          </header>
          <div className="activity-list">
            {activities.slice(0, 4).map(activity => (
              <article
                className="activity-item"
                key={activity.id}
              >
                <div className="activity-meta">
                  <span>{activity.date}</span>
                  <strong>{activity.type}</strong>
                </div>
                <div>
                  <h2>{activity.title}</h2>
                  <p>{activity.summary}</p>
                </div>
              </article>
            ))}
            {!activities.length && <p className="activity-empty">{t.empty}</p>}
          </div>
        </aside>
      </div>
      <span className="scroll-cue">{t.scrollExplore}</span>
      <div className="carousel-controls">
        <span className="carousel-caption">
          {[localize(activeSlide.title, locale).text, activeSlide.location, activeSlide.date]
            .filter(Boolean)
            .join(' · ') || t.heroImage}
        </span>
        <span>
          {String(activeIndex + 1).padStart(2, '0')} / {String(enabledSlides.length).padStart(2, '0')}
        </span>
        <span
          className="carousel-progress"
          aria-hidden="true"
        >
          {enabledSlides.map((slide, index) => (
            <i
              className={index === activeIndex ? 'is-active' : ''}
              key={slide.id}
            />
          ))}
        </span>
        {enabledSlides.length > 1 && (
          <span className="carousel-buttons">
            <button
              id="hero-previous-trigger"
              type="button"
              aria-label={t.previousImage}
              onClick={() => changeSlide(-1)}
            >
              <ArrowLeft size={14} />
            </button>
            <button
              id="hero-next-trigger"
              type="button"
              aria-label={t.nextImage}
              onClick={() => changeSlide(1)}
            >
              <ArrowRight size={14} />
            </button>
          </span>
        )}
      </div>
    </section>
  )
}
