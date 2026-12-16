// Contact entries accept a link, an email address, a phone number or a plain account name such as a
// WeChat ID. This turns what the owner typed into a safe link (or none) and a short label to show.

export type ContactKind =
  'email' | 'phone' | 'github' | 'linkedin' | 'wechat' | 'whatsapp' | 'xiaohongshu' | 'x' | 'web' | 'text'

export type ContactView = {
  kind: ContactKind
  // Only http(s), mailto and tel links; null for plain text, which visitors copy instead.
  href: string | null
  display: string
}

export const CONTACT_VALUE_MAX = 200
const ALLOWED_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:'])
const SCHEME = /^([a-z][a-z0-9+.-]*):/i
const EMAIL = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+$/
const PHONE = /^\+?[\d\s().-]{6,}$/
const PHONE_LABEL = /电话|手机|phone|mobile|tel/i
const DOMAIN = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?(?:[/?#]\S*)?$/i

// A value is unsafe only when it names a scheme other than http(s), mailto or tel (javascript:, data:, …).
export function isSafeContactValue(value: string) {
  const match = value.trim().match(SCHEME)
  if (!match) return true
  // "localhost:3000" or "wechat:id" style text has no "//" and is not a known link scheme, but treat any
  // explicit scheme strictly so nothing unexpected becomes clickable.
  return ALLOWED_SCHEMES.has(`${match[1].toLowerCase()}:`)
}

function kindFrom(label: string, host: string): ContactKind | null {
  const text = `${label} ${host}`.toLowerCase()
  if (/微信|wechat|weixin/.test(text)) return 'wechat'
  if (/小红书|xiaohongshu|xhslink|xhs\b/.test(text)) return 'xiaohongshu'
  if (/whatsapp|wa\.me/.test(text)) return 'whatsapp'
  if (/github/.test(text)) return 'github'
  if (/linkedin|领英/.test(text)) return 'linkedin'
  if (/(^|\s|\.)x\.com|twitter/.test(text)) return 'x'
  return null
}

function shortUrl(url: URL) {
  return `${url.host.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}${url.search}`
}

export function parseContact(label: string, raw: string): ContactView {
  const value = raw.trim()
  const named = kindFrom(label, '')

  // A WeChat ID is not a link even when it looks like a phone number.
  if (named === 'wechat' && !SCHEME.test(value)) return { kind: 'wechat', href: null, display: value }

  const scheme = value.match(SCHEME)?.[1].toLowerCase()
  if (scheme === 'mailto') return { kind: 'email', href: value, display: value.slice(7).split('?')[0] }
  if (scheme === 'tel') return { kind: named ?? 'phone', href: value, display: value.slice(4) }
  if (scheme && scheme !== 'http' && scheme !== 'https') return { kind: 'text', href: null, display: value }

  if (!scheme && EMAIL.test(value)) return { kind: 'email', href: `mailto:${value}`, display: value }
  // Bare numbers are phone numbers only when the label says so or they start with +; a QQ number stays text.
  if (!scheme && PHONE.test(value) && (value.startsWith('+') || named === 'whatsapp' || PHONE_LABEL.test(label))) {
    const digits = value.replace(/[\s().-]/g, '')
    if (named === 'whatsapp')
      return { kind: 'whatsapp', href: `https://wa.me/${digits.replace('+', '')}`, display: value }
    return { kind: 'phone', href: `tel:${digits}`, display: value }
  }

  const candidate = scheme ? value : DOMAIN.test(value) ? `https://${value}` : ''
  if (candidate) {
    try {
      const url = new URL(candidate)
      const kind = kindFrom(label, url.host) ?? 'web'
      const [first, second] = url.pathname.split('/').filter(Boolean)
      const display =
        (kind === 'github' || kind === 'x') && first
          ? `@${first}`
          : kind === 'linkedin' && first === 'in' && second
            ? `/in/${second}`
            : shortUrl(url)
      return { kind, href: url.toString(), display }
    } catch {
      /* Not a usable URL after all: show it as text. */
    }
  }
  return { kind: named ?? 'text', href: null, display: value }
}
