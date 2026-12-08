import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { EntryCard, ProjectCard } from '@/components/ContentCard'
import { ChapterProgress } from '@/components/ChapterProgress'
import { HeroShowcase, type HeroActivity } from '@/components/HeroShowcase'
import { IdeaHopper } from '@/components/IdeaHopper'
import { copy, isLocale, localize } from '@/lib/i18n'
import { publicData } from '@/lib/public'
import { notFound } from 'next/navigation'

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  const { profile, entries, projects, heroSlides, isUnavailable } = await publicData()
  const name = localize(profile?.name, locale).text
  const activities: HeroActivity[] = [...projects, ...entries]
    .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
    .slice(0, 4)
    .map(item => ({
      id: item.id,
      date: new Date(item.updatedAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'short',
        day: '2-digit'
      }),
      type: 'kind' in item ? t[item.kind] : t.work,
      title: localize(item.title, locale).text,
      summary: localize(item.summary, locale).text
    }))
  return (
    <>
      <HeroShowcase
        locale={locale}
        slides={heroSlides}
        activities={activities}
        name={name}
        headline={localize(profile?.headline, locale).text}
        bio={localize(profile?.bio, locale).text}
        projectCount={projects.length}
        noteCount={entries.length}
        fieldCount={new Set(entries.map(entry => entry.kind)).size}
      />
      <ChapterProgress locale={locale} />
      {isUnavailable && <p className="notice">{t.loadError}</p>}
      <section
        id="home-shelf"
        className="section home-shelf"
      >
        <div className="shelf-column shelf-projects">
          <div className="section-heading">
            <div>
              <span className="section-index">01 / WORK</span>
              <h2>{t.selectedWork}</h2>
            </div>
            <Link
              className="text-link"
              href={`/${locale}/work`}
            >
              {t.viewAll}
              <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="project-grid">
            {projects
              .filter(item => item.featured)
              .slice(0, 2)
              .concat(
                projects
                  .filter(item => !item.featured)
                  .slice(0, Math.max(0, 2 - projects.filter(item => item.featured).length))
              )
              .map(project => (
                <ProjectCard
                  key={project.id}
                  locale={locale}
                  project={project}
                />
              ))}
            {!projects.length && <div className="empty-state">{t.noProjects}</div>}
          </div>
        </div>
        <div className="shelf-column shelf-notes">
          <div className="section-heading">
            <div>
              <span className="section-index">02 / JOURNAL</span>
              <h2>{t.recentNotes}</h2>
            </div>
            <Link
              className="text-link"
              href={`/${locale}/journal`}
            >
              {t.viewAll}
              <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="entry-grid">
            {entries.slice(0, 4).map(entry => (
              <EntryCard
                key={entry.id}
                entry={entry}
                locale={locale}
              />
            ))}
            {!entries.length && <div className="empty-state">{t.empty}</div>}
          </div>
        </div>
        <div className="shelf-column shelf-inventory">
          <div className="section-heading">
            <div>
              <span className="section-index">03 / INDEX</span>
              <h2>{t.inventory}</h2>
            </div>
          </div>
          <div className="inventory-grid">
            {(['skill', 'tool', 'exploration', 'life'] as const).map((kind, index) => (
              <Link
                key={kind}
                className={`inventory-item inventory-${index + 1}`}
                href={`/${locale}/journal?kind=${kind}`}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                <strong>{t[kind]}</strong>
                <ArrowUpRight size={16} />
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section
        id="idea-hopper"
        className="section home-idea-section"
      >
        <IdeaHopper locale={locale} />
      </section>
      <section
        id="home-contact"
        className="section"
        style={{ borderBottom: 0 }}
      >
        <div className="contact-band">
          <div>
            <span className="eyebrow">03 / CONTACT</span>
            <h2>{t.sayHello}</h2>
          </div>
          <Link
            className="button-primary"
            href={`/${locale}/contact`}
          >
            {t.contact}
            <ArrowUpRight size={18} />
          </Link>
        </div>
      </section>
    </>
  )
}
