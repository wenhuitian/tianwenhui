import type { Locale } from '@/lib/i18n'
import { BuddyToggle } from './BuddyToggle'

// Filing numbers are read at build time; rebuild after setting them.
const ICP_NUMBER = process.env.NEXT_PUBLIC_ICP_NUMBER?.trim()
const PSB_NUMBER = process.env.NEXT_PUBLIC_PSB_NUMBER?.trim()
const PSB_CODE = PSB_NUMBER?.match(/\d{6,}/)?.[0]

export function SiteFooter({ locale, name }: { locale: Locale; name?: string }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <span>
          © {new Date().getFullYear()}
          {name ? ` ${name}` : ''}
        </span>
        <BuddyToggle locale={locale} />
      </div>
      {(ICP_NUMBER || PSB_NUMBER) && (
        <div className="footer-filings">
          {ICP_NUMBER && (
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noopener noreferrer"
            >
              {ICP_NUMBER}
            </a>
          )}
          {PSB_NUMBER && (
            <a
              href={
                PSB_CODE ? `https://beian.mps.gov.cn/#/query/webSearch?code=${PSB_CODE}` : 'https://beian.mps.gov.cn/'
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              {PSB_NUMBER}
            </a>
          )}
        </div>
      )}
    </footer>
  )
}
