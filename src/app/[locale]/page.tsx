import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowUpRight } from 'lucide-react'
import { ContactPanel } from '@/components/ContactPanel'
import { DocumentShelf, type ShelfDocument, type ShelfFilter } from '@/components/DocumentShelf'
import { ExperienceRail, type RailEntry } from '@/components/ExperienceRail'
import { GuestWall } from '@/components/GuestWall'
import { Markdown } from '@/components/Markdown'
import { MonthDial } from '@/components/MonthDial'
import { PhotoTrail } from '@/components/PhotoTrail'
import { PhotoWallIntro } from '@/components/PhotoWallIntro'
import { ProjectCoverflow, type CoverflowCard } from '@/components/ProjectCoverflow'
import { TiltCard } from '@/components/TiltCard'
import { experienceEras, experienceInitial, experienceRange, sortExperience } from '@/lib/experience'
import { copy, isLocale, localize, type Locale } from '@/lib/i18n'
import { buildMonthSlots } from '@/lib/month-dial'
import { sizedUrl, WALL_SIZE, wallPhotos } from '@/lib/photo-wall'
import { hasExperience, publicData } from '@/lib/public'
import type { Entry, ExperienceInput, Project } from '@/lib/schema'
import { WRITABLE_KINDS, SECTION_LABELS } from '@/lib/sections'

// Markdown shown as one plain line: the hero biography and project card excerpts.
function plainText(markdown: string) {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]+/g, '')
    .replace(/^\s*(?:[#>|]+|[-+]\s|\d+\.\s)/gm, ' ')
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

function experienceRail(experience: ExperienceInput, locale: Locale) {
  const t = copy[locale]
  const items = sortExperience(experience.items.filter(item => item.enabled))
  const entries: RailEntry[] = items.map(item => ({
    key: item.id,
    org: localize(item.org, locale).text,
    role: localize(item.role, locale).text,
    range: experienceRange(item, locale),
    logo: item.logo ? sizedUrl(item.logo, 160) : '',
    initial: experienceInitial(item, locale),
    link: item.link
  }))
  const details = items.map(item => <Markdown key={item.id}>{localize(item.description, locale).text}</Markdown>)
  const eras = experienceEras(items, t.experienceNow)
  if (experience.more.enabled) {
    entries.push({
      key: 'more',
      org: t.experienceMore,
      role: t.experienceMoreTitle,
      range: '',
      logo: '',
      initial: '',
      link: '',
      isMore: true
    })
    details.push(<Markdown key="more">{localize(experience.more.description, locale).text}</Markdown>)
    eras.push({ key: 'more', label: '', count: 1 })
  }
  return { entries, details, eras }
}

// The middle card opens the project's first web link in a new tab, or its page here when it has none.
function coverflowCards(projects: Project[], locale: Locale): CoverflowCard[] {
  return projects.map(project => {
    const link = project.links.find(value => /^https?:\/\//.test(value))
    const title = localize(project.title, locale).text
    return {
      key: project.id,
      href: link ?? `/${locale}/projects/${project.slug}`,
      external: Boolean(link),
      cover: project.cover ? sizedUrl(project.cover, 900) : '',
      initial: Array.from(title)[0] ?? '·',
      tags: project.tags,
      title,
      summary: localize(project.summary, locale).text,
      excerpt: plainText(localize(project.body, locale).text).slice(0, 160)
    }
  })
}

function shelf(entries: Entry[], locale: Locale) {
  const t = copy[locale]
  const documents: ShelfDocument[] = entries.map(entry => ({
    id: entry.id,
    href: `/${locale}/journal/${entry.slug}`,
    kind: entry.kind,
    kindLabel: t[entry.kind],
    title: localize(entry.title, locale).text,
    summary: localize(entry.summary, locale).text,
    date: formatDate(entry.updatedAt, locale)
  }))
  const filters: ShelfFilter[] = [
    { kind: 'all', label: t.all },
    ...WRITABLE_KINDS.filter(kind => entries.some(entry => entry.kind === kind)).map(kind => ({
      kind,
      label: t[SECTION_LABELS[kind]]
    }))
  ]
  return { documents, filters }
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  const { profile, entries, projects, photoWall, counts, guestNotes, monthEntries, experience, isUnavailable } =
    await publicData()
  const name = localize(profile?.name, locale).text
  const headline = localize(profile?.headline, locale).text
  const bio = plainText(localize(profile?.bio, locale).text)
  const wall = wallPhotos(photoWall, WALL_SIZE)
  const byDate = [...entries].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
  const latest = byDate[0]
  const showExperience = hasExperience(experience)
  const rail = showExperience ? experienceRail(experience, locale) : null
  const docs = shelf(byDate, locale)
  const tally = (
    [
      ['work', t.work],
      ['life', t.life],
      ['exploration', t.explore]
    ] as const
  )
    .map(([kind, label]) => ({ kind, label, count: counts[kind] ?? 0 }))
    .filter(item => item.count > 0)
  const primary = projects.length
    ? { href: '#projects', label: t.viewProjects }
    : byDate.length
      ? { href: '#documents', label: t.viewDocuments }
      : null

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
          {primary && (
            <div className="home-hero-actions">
              <a
                className="button-primary"
                href={primary.href}
              >
                {primary.label}
              </a>
            </div>
          )}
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

      {rail && (
        <section
          className="home-band"
          id="experience"
          aria-labelledby="experience-title"
        >
          <div className="band-heading">
            <div>
              <h2 id="experience-title">{t.experienceTitle}</h2>
              <p className="section-intro">{t.experienceIntro}</p>
            </div>
          </div>
          <ExperienceRail
            label={t.experienceTabs}
            entries={rail.entries}
            eras={rail.eras}
            details={rail.details}
          />
        </section>
      )}

      {projects.length > 0 && (
        <section
          className="home-band home-projects"
          id="projects"
          aria-labelledby="projects-title"
        >
          <div className="band-heading">
            <div>
              <h2 id="projects-title">{t.projectsTitle}</h2>
              <p className="section-intro">{t.projectsIntro}</p>
            </div>
          </div>
          <ProjectCoverflow
            cards={coverflowCards(projects, locale)}
            label={t.projectsCarousel}
            goToLabel={t.projectGoTo}
          />
        </section>
      )}

      <section
        className="home-band"
        id="year"
      >
        <MonthDial
          locale={locale}
          months={buildMonthSlots(new Date(), monthEntries, locale)}
        />
      </section>

      {byDate.length > 0 && (
        <section
          className="home-band"
          id="documents"
          aria-labelledby="documents-title"
        >
          <div className="band-heading">
            <div>
              <h2 id="documents-title">{t.documentsTitle}</h2>
              <p className="section-intro">{t.documentsIntro}</p>
            </div>
            <Link
              className="text-link"
              href={`/${locale}/journal`}
            >
              {t.viewAll}
            </Link>
          </div>
          <DocumentShelf
            documents={docs.documents}
            filters={docs.filters}
            filterLabel={t.documentsFilter}
          />
        </section>
      )}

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

      <section
        className="home-band"
        id="contact"
        aria-labelledby="contact-title"
      >
        <div className="band-heading">
          <h2 id="contact-title">{t.sayHello}</h2>
        </div>
        <ContactPanel
          locale={locale}
          headline={headline}
          intro={localize(profile?.contactIntro, locale).text}
          contacts={profile?.contacts ?? []}
          noteHref="#guestbook"
        />
      </section>
    </>
  )
}
