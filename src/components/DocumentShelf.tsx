'use client'

import Link from 'next/link'
import { useState } from 'react'

export type ShelfDocument = {
  id: string
  href: string
  kind: string
  kindLabel: string
  title: string
  summary: string
  date: string
}
export type ShelfFilter = { kind: string; label: string }

const SHOWN = 6

// The newest documents with category chips. Filtering happens in the browser over the documents
// already on the page; "view all" goes to the full list.
export function DocumentShelf({
  documents,
  filters,
  filterLabel
}: {
  documents: ShelfDocument[]
  filters: ShelfFilter[]
  filterLabel: string
}) {
  const [kind, setKind] = useState('all')
  const shown = documents.filter(document => kind === 'all' || document.kind === kind).slice(0, SHOWN)

  return (
    <div className="doc-shelf">
      {filters.length > 2 && (
        <div
          className="filter-tabs doc-filters"
          role="group"
          aria-label={filterLabel}
        >
          {filters.map(filter => (
            <button
              key={filter.kind}
              type="button"
              className={kind === filter.kind ? 'active' : undefined}
              aria-pressed={kind === filter.kind}
              onClick={() => setKind(filter.kind)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      )}
      <div className="note-grid">
        {shown.map(document => (
          <Link
            className="note-card"
            key={document.id}
            href={document.href}
          >
            <span className="note-card-meta">
              <span className={`category-dot ${document.kind}`} />
              {document.kindLabel}，{document.date}
            </span>
            <span className="note-card-title">{document.title}</span>
            {document.summary && <span className="note-card-summary">{document.summary}</span>}
          </Link>
        ))}
      </div>
    </div>
  )
}
