'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { copy, type Locale } from '@/lib/i18n'

export function SiteHeader({ locale, name }: { locale: Locale; name?: string }) {
  const t = copy[locale]
  const pathname = usePathname()
  const [isOpen, setOpen] = useState(false)
  const links = [
    ['', t.home],
    ['about', t.about],
    ['work', t.work],
    ['journal', t.journal],
    ['contact', t.contact]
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
          {links.map(([path, label]) => (
            <Link
              key={path}
              onClick={() => setOpen(false)}
              className={pathname === `/${locale}${path ? `/${path}` : ''}` ? 'active' : ''}
              href={`/${locale}${path ? `/${path}` : ''}`}
            >
              {label}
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
          <Link
            className="nav-contact"
            href={`/${locale}/contact`}
            aria-label={t.sayHello}
          >
            <ArrowUpRight size={16} />
          </Link>
        </nav>
      </div>
    </header>
  )
}
