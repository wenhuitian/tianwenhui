import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowUpRight } from 'lucide-react'
import { CuriosityCube } from '@/components/CuriosityCube'
import { GuestWall } from '@/components/GuestWall'
import { MonthDial } from '@/components/MonthDial'
import { PhotoTrail } from '@/components/PhotoTrail'
import { PhotoWallIntro } from '@/components/PhotoWallIntro'
import { TiltCard } from '@/components/TiltCard'
import { copy, isLocale, localize, type Locale } from '@/lib/i18n'
import { buildMonthSlots } from '@/lib/month-dial'
import { WALL_SIZE, wallPhotos } from '@/lib/photo-wall'
import { publicData } from '@/lib/public'
import type { Entry, Project } from '@/lib/schema'

// The biography is Markdown; the hero shows it as one plain line.
function plainText(markdown: string) {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatDate(value: string, locale: Locale) {
  if (!value) return ''
  return new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Shanghai'
  }).format(new Date(value))
}

type WorkItem = { key: string; href: string; title: string; summary: string; meta: string }

function workItems(projects: Project[], entries: Entry[], locale: Locale): WorkItem[] {
  const t = copy[locale]
  const fromProjects = projects.slice(0, 2).map(project => ({
    key: project.id,
    href: `/${locale}/work/${project.slug}`,
    title: localize(project.title, locale).text,
    summary: localize(project.summary, locale).text,
    meta: project.date || t.projects
  }))
  const fromDocuments = entries
    .filter(entry => entry.kind === 'work')
    .slice(0, 4 - fromProjects.length)
    .map(entry => ({
      key: entry.id,
      href: `/${locale}/journal/${entry.slug}`,
      title: localize(entry.title, locale).text,
      summary: localize(entry.summary, locale).text,
      meta: formatDate(entry.updatedAt, locale)
    }))
  return [...fromProjects, ...fromDocuments]
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  const { profile, entries, projects, photoWall, counts, guestNotes, monthEntries, isUnavailable } = await publicData()
  const name = localize(profile?.name, locale).text
  const headline = localize(profile?.headline, locale).text
  const bio = plainText(localize(profile?.bio, locale).text)
  const wall = wallPhotos(photoWall, WALL_SIZE)
  const byDate = [...entries].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
  const latest = byDate[0]
  const notes = byDate.filter(entry => entry.kind !== 'work' && entry.kind !== 'life').slice(0, 3)
  const work = workItems(projects, byDate, locale)
  const tally = (
    [
      ['work', t.work],
      ['life', t.life],
      ['exploration', t.explore]
    ] as const
  )
    .map(([kind, label]) => ({ kind, label, count: counts[kind] ?? 0 }))
    .filter(item => item.count > 0)

  return (
    <>
      <PhotoWallIntro
        locale={locale}
        photos={wall}
      />
      {isUnavailable && <p className="notice">{t.loadError}</p>}
      <PhotoTrail
        className="home-hero"
        labelledBy="home-name"
        photos={wall.map(photo => ({ src: photo.src, focus: `${photo.focusX}% ${photo.focusY}%` }))}
      >
        <div className="home-hero-copy">
          <h1 id="home-name">{name || t.noProfile}</h1>
          <p className="home-hero-role">{headline || t.intro}</p>
          <p className="home-hero-bio">{bio || t.introNote}</p>
          <div className="home-hero-actions">
            <Link
              className="button-primary"
              href={`/${locale}/work`}
            >
              {t.viewWork}
            </Link>
            <Link
              className="secondary-button"
              href={`/${locale}/about`}
            >
              {t.about}
            </Link>
          </div>
          <p className="trail-hint">
            <span className="trail-hint-pointer">{t.trailHint}</span>
            <span className="trail-hint-touch">{t.trailHintTouch}</span>
          </p>
        </div>
        <TiltCard className="home-hero-card">
          <div className="latest-card">
            {/* The first photo of the wall, so the owner picks it in the photo wall manager. */}
            <div
              className="latest-card-photo"
              style={{ backgroundColor: wall[0]?.color }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={wall[0]?.srcLarge}
                alt={wall[0]?.title[locale] ?? ''}
                style={{ objectPosition: `${wall[0]?.focusX}% ${wall[0]?.focusY}%` }}
              />
            </div>
            <div className="latest-card-body">
              <p className="latest-card-label">{t.latestUpdate}</p>
              {latest ? (
                <Link
                  className="latest-card-title"
                  href={`/${locale}/journal/${latest.slug}`}
                >
                  {localize(latest.title, locale).text}
                  <ArrowUpRight
                    size={18}
                    aria-hidden="true"
                  />
                </Link>
              ) : (
                <p className="latest-card-title">{t.noLatestUpdate}</p>
              )}
              {latest && (
                <p className="latest-card-meta">
                  {t[latest.kind]}，{formatDate(latest.updatedAt, locale)}
                </p>
              )}
              {tally.length > 0 && (
                <ul className="latest-card-tally">
                  {tally.map(item => (
                    <li key={item.kind}>
                      <strong>{item.count}</strong> {item.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </TiltCard>
      </PhotoTrail>

      <section
        className="home-band"
        id="film"
      >
        <MonthDial
          locale={locale}
          months={buildMonthSlots(new Date(), monthEntries, locale)}
        />
      </section>

      <section
        className="home-band home-work"
        id="work"
      >
        <div className="home-work-list">
          <div className="band-heading">
            <h2>{t.work}</h2>
            <Link
              className="text-link"
              href={`/${locale}/work`}
            >
              {t.viewAll}
            </Link>
          </div>
          {work.length ? (
            <ol className="work-list">
              {work.map(item => (
                <li key={item.key}>
                  <Link href={item.href}>
                    <span className="work-list-title">{item.title}</span>
                    {item.summary && <span className="work-list-summary">{item.summary}</span>}
                    <span className="work-list-meta">{item.meta}</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty-state">{t.noProjects}</p>
          )}
        </div>
        <CuriosityCube locale={locale} />
      </section>

      <section
        className="home-band"
        id="notes"
      >
        <div className="band-heading">
          <div>
            <h2>{t.docsTitle}</h2>
            <p className="section-intro">{t.docsIntro}</p>
          </div>
          <Link
            className="text-link"
            href={`/${locale}/journal?kind=exploration`}
          >
            {t.viewAll}
          </Link>
        </div>
        {notes.length ? (
          <div className="note-grid">
            {notes.map(entry => (
              <Link
                className="note-card"
                key={entry.id}
                href={`/${locale}/journal/${entry.slug}`}
              >
                <span className="note-card-meta">
                  {t[entry.kind]}，{formatDate(entry.updatedAt, locale)}
                </span>
                <span className="note-card-title">{localize(entry.title, locale).text}</span>
                {localize(entry.summary, locale).text && (
                  <span className="note-card-summary">{localize(entry.summary, locale).text}</span>
                )}
              </Link>
            ))}
          </div>
        ) : (
          <p className="empty-state">{t.noDocs}</p>
        )}
      </section>

      <section
        className="home-band"
        id="guestbook"
      >
        <div className="band-heading">
          <div>
            <h2>{t.noteWallTitle}</h2>
            <p className="section-intro">{t.noteWallIntro}</p>
          </div>
        </div>
        <GuestWall
          locale={locale}
          notes={guestNotes}
        />
      </section>

      <section className="home-band home-contact">
        <h2>{t.sayHello}</h2>
        {profile?.contacts.length ? (
          <ul className="home-contact-links">
            {profile.contacts.map(contact => (
              <li key={contact.url}>
                <a
                  href={contact.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {contact.label}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="section-intro">{t.noContact}</p>
        )}
      </section>
    </>
  )
}
