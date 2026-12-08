'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'

export function SiteHeader({ locale, name }: { locale: Locale; name?: string }) {
  const t = copy[locale]
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isOpen, setOpen] = useState(false)
  const links = [
    { path: '', label: t.home, active: pathname === `/${locale}` },
    { path: 'work', label: t.work, active: pathname === `/${locale}/work` },
    {
      path: 'journal?kind=life',
      label: t.life,
      active: pathname === `/${locale}/journal` && searchParams.get('kind') === 'life'
    },
    { path: 'contact', label: t.contact, active: pathname === `/${locale}/contact` },
    {
      path: 'journal?kind=exploration',
      label: t.explore,
      active: pathname === `/${locale}/journal` && searchParams.get('kind') === 'exploration'
    }
  ]
  const other = locale === 'zh' ? 'en' : 'zh'
  const otherPath = pathname.replace(/^\/(zh|en)/, `/${other}`)
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link
          className="wordmark"
          href={`/${locale}`}
          aria-label={t.home}
        >
          <span>{name || 'PERSONAL ARCHIVE'}</span>
          <span
            className="brand-dot"
            aria-hidden="true"
          />
        </Link>
        <button
          className="mobile-menu icon-button"
          aria-label={isOpen ? t.close : t.menu}
          aria-expanded={isOpen}
          onClick={() => setOpen(!isOpen)}
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav
          className={isOpen ? 'nav-links is-open' : 'nav-links'}
          aria-label="Main navigation"
        >
          {links.map(link => (
            <Link
              key={link.path}
              onClick={() => setOpen(false)}
              className={link.active ? 'active' : ''}
              href={`/${locale}${link.path ? `/${link.path}` : ''}`}
            >
              {link.label}
            </Link>
          ))}
          <Link
            className="language-switch"
            href={otherPath}
            lang={other}
            aria-label={other === 'en' ? 'Switch to English' : '切换为中文'}
          >
            {other.toUpperCase()}
          </Link>
        </nav>
      </div>
    </header>
  )
}
