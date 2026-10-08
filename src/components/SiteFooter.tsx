import Link from 'next/link'
import { copy, type Locale } from '@/lib/i18n'

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <span>© {new Date().getFullYear()} PERSONAL ARCHIVE</span>
        <div>
          <Link href={`/${locale}/me`}>{t.private}</Link>
          <Link href={`/${locale}/admin`}>{t.admin}</Link>
        </div>
        <span>
          MADE WITH CURIOSITY <span aria-hidden="true">✳</span>
        </span>
      </div>
    </footer>
  )
}
