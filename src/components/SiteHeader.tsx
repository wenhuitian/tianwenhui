'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { LayoutGrid, Menu, Moon, Sun, X } from 'lucide-react'
import { INTRO_REPLAY_EVENT, INTRO_REPLAY_KEY, THEME_KEY } from '@/lib/client-keys'
import { copy, type Locale } from '@/lib/i18n'

type Theme = 'light' | 'dark'

// The theme lives on <html data-theme>; the boot script sets it before the first paint.
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

export function SiteHeader({ locale, name }: { locale: Locale; name?: string }) {
  const t = copy[locale]
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [isOpen, setOpen] = useState(false)
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => 'dark' as Theme)
  const isHome = pathname === `/${locale}`

  // The boot script already set data-theme; this re-applies it after React's dev remounts.
  // The site is dark until the visitor picks the light theme.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = storedTheme() ?? 'dark'
  }, [])

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      /* Private mode: the choice lasts for this page only. */
    }
  }

  function replayIntro() {
    setOpen(false)
    if (isHome) {
      window.dispatchEvent(new Event(INTRO_REPLAY_EVENT))
      return
    }
    try {
      sessionStorage.setItem(INTRO_REPLAY_KEY, '1')
    } catch {
      /* Without storage the wall simply does not replay. */
    }
    router.push(`/${locale}`)
  }

  const links = [
    { path: '', label: t.home, active: isHome },
    { path: 'work', label: t.work, active: pathname.startsWith(`/${locale}/work`) },
    {
      path: 'journal?kind=life',
      label: t.life,
      active: pathname === `/${locale}/journal` && searchParams.get('kind') === 'life'
    },
    {
      path: 'journal?kind=exploration',
      label: t.explore,
      active: pathname === `/${locale}/journal` && searchParams.get('kind') === 'exploration'
    },
    { path: 'contact', label: t.contact, active: pathname === `/${locale}/contact` }
  ]
  const other = locale === 'zh' ? 'en' : 'zh'
  const query = searchParams.toString()
  const otherPath = `${pathname.replace(/^\/(zh|en)/, `/${other}`)}${query ? `?${query}` : ''}`

  return (
    <header className="site-header">
      <div className="header-inner">
        {name && (
          <Link
            className="wordmark"
            href={`/${locale}`}
          >
            {name}
          </Link>
        )}
        <button
          className="mobile-menu icon-button"
          aria-label={isOpen ? t.close : t.menu}
          aria-expanded={isOpen}
          aria-controls="site-nav"
          onClick={() => setOpen(!isOpen)}
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav
          id="site-nav"
          className={isOpen ? 'nav-links is-open' : 'nav-links'}
          aria-label={locale === 'zh' ? '主导航' : 'Main navigation'}
        >
          {links.map(link => (
            <Link
              key={link.path}
              onClick={() => setOpen(false)}
              aria-current={link.active ? 'page' : undefined}
              href={`/${locale}${link.path ? `/${link.path}` : ''}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className={isOpen ? 'header-tools is-open' : 'header-tools'}>
          <button
            className="icon-button replay-button"
            type="button"
            aria-label={t.introReplay}
            title={t.introReplay}
            onClick={replayIntro}
          >
            <LayoutGrid size={17} />
          </button>
          <button
            className="icon-button"
            type="button"
            aria-label={theme === 'dark' ? t.themeToLight : t.themeToDark}
            title={theme === 'dark' ? t.themeToLight : t.themeToDark}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <Link
            className="language-switch"
            href={otherPath}
            lang={other === 'en' ? 'en' : 'zh-CN'}
            aria-label={other === 'en' ? 'Switch to English' : '切换为中文'}
          >
            {other === 'en' ? 'EN' : '中'}
          </Link>
        </div>
      </div>
    </header>
  )
}
