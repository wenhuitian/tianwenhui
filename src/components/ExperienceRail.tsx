'use client'

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

export type RailEntry = {
  key: string
  org: string
  role: string
  range: string
  logo: string
  initial: string
  link: string
  isMore?: boolean
}
export type RailEra = { key: string; label: string; count: number }

function Logo({ entry }: { entry: RailEntry }) {
  if (entry.isMore)
    return (
      <span
        className="exp-logo is-more"
        aria-hidden="true"
      >
        •••
      </span>
    )
  return (
    <span
      className="exp-logo"
      aria-hidden="true"
    >
      {entry.logo ? (
        // Owner-supplied logos come from several hosts; next/image's allowlist does not fit here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={entry.logo}
          alt=""
          draggable={false}
        />
      ) : (
        <span className="exp-logo-initial">{entry.initial}</span>
      )}
    </span>
  )
}

function Heading({ entry, as: Tag = 'p' }: { entry: RailEntry; as?: 'p' | 'span' }) {
  return (
    <Tag className="exp-org">
      {entry.link ? (
        <a
          href={entry.link}
          target="_blank"
          rel="noopener noreferrer"
        >
          {entry.org}
        </a>
      ) : (
        entry.org
      )}
    </Tag>
  )
}

// The experience timeline. On wide screens: a row of logos grouped by era, and one detail card for the
// selected role. On phones: an accordion. Descriptions arrive already rendered from Markdown on the server.
export function ExperienceRail({
  label,
  entries,
  eras,
  details
}: {
  label: string
  entries: RailEntry[]
  eras: RailEra[]
  details: ReactNode[]
}) {
  const [selected, setSelected] = useState(0)
  const [open, setOpen] = useState(0)
  const nodes = useRef<(HTMLButtonElement | null)[]>([])
  const baseId = useId()
  const current = entries[selected]

  function select(index: number, focus = false) {
    const next = (index + entries.length) % entries.length
    setSelected(next)
    const node = nodes.current[next]
    if (focus) node?.focus()
    node?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowRight: selected + 1,
      ArrowDown: selected + 1,
      ArrowLeft: selected - 1,
      ArrowUp: selected - 1,
      Home: 0,
      End: entries.length - 1
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    select(moves[event.key], true)
  }

  if (!current) return null

  return (
    <div className="exp">
      <div className="exp-rail-view">
        <div
          className="exp-track"
          style={{ '--count': entries.length } as CSSProperties}
        >
          <div
            className="exp-eras"
            aria-hidden="true"
          >
            {eras.map(era => (
              <span
                key={era.key}
                className="exp-era"
                style={{ gridColumn: `span ${era.count}` }}
              >
                {era.label}
              </span>
            ))}
          </div>
          <div
            className="exp-rail"
            role="tablist"
            aria-label={label}
            aria-orientation="horizontal"
            onKeyDown={onKeyDown}
          >
            {entries.map((entry, index) => (
              <button
                key={entry.key}
                ref={element => {
                  nodes.current[index] = element
                }}
                id={`${baseId}-tab-${index}`}
                className={`exp-node${index === selected ? ' is-active' : ''}`}
                type="button"
                role="tab"
                aria-selected={index === selected}
                aria-controls={`${baseId}-panel`}
                tabIndex={index === selected ? 0 : -1}
                onClick={() => select(index)}
              >
                <Logo entry={entry} />
                <span className="exp-node-label">{entry.org}</span>
                <span className="sr-only">
                  ，{entry.role}，{entry.range}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div
          id={`${baseId}-panel`}
          className="exp-panel"
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${selected}`}
        >
          <div
            className="exp-panel-inner"
            key={current.key}
          >
            <div className="exp-panel-head">
              <Logo entry={current} />
              <div>
                <h3 className="exp-role">{current.role}</h3>
                <Heading entry={current} />
                {current.range && <p className="exp-range">{current.range}</p>}
              </div>
            </div>
            <div className="exp-panel-body">{details[selected]}</div>
          </div>
        </div>
      </div>

      <ul className="exp-acc-view">
        {entries.map((entry, index) => {
          const isOpen = open === index
          return (
            <li
              key={entry.key}
              className={`exp-acc-item${isOpen ? ' is-open' : ''}`}
            >
              <h3>
                <button
                  className="exp-acc-head"
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${baseId}-acc-${index}`}
                  onClick={() => setOpen(isOpen ? -1 : index)}
                >
                  <Logo entry={entry} />
                  <span className="exp-acc-text">
                    <span className="exp-role">{entry.role}</span>
                    <span className="exp-acc-meta">
                      {entry.org}
                      {entry.range && ` · ${entry.range}`}
                    </span>
                  </span>
                  <ChevronRight
                    className="exp-acc-chevron"
                    size={18}
                    aria-hidden="true"
                  />
                </button>
              </h3>
              <div
                id={`${baseId}-acc-${index}`}
                className="exp-acc-panel"
                hidden={!isOpen}
              >
                {entry.link && <Heading entry={entry} />}
                {details[index]}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
