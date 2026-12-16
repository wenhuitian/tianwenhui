'use client'

import { useRef, useState } from 'react'
import {
  AtSign,
  Check,
  Copy,
  Github,
  Globe,
  Linkedin,
  Mail,
  MessageCircle,
  Phone,
  StickyNote,
  Twitter,
  type LucideIcon
} from 'lucide-react'
import { parseContact, type ContactKind } from '@/lib/contact'
import { copy, type Locale } from '@/lib/i18n'

export type PanelContact = { label: string; url: string }

const ICONS: Record<Exclude<ContactKind, 'xiaohongshu'>, LucideIcon> = {
  email: Mail,
  phone: Phone,
  github: Github,
  linkedin: Linkedin,
  wechat: MessageCircle,
  whatsapp: Phone,
  x: Twitter,
  web: Globe,
  text: AtSign
}

function Icon({ kind }: { kind: ContactKind }) {
  if (kind === 'xiaohongshu')
    return (
      <span
        className="contact-icon is-xiaohongshu"
        aria-hidden="true"
      >
        小红书
      </span>
    )
  const Glyph = ICONS[kind]
  return (
    <span
      className={`contact-icon is-${kind}`}
      aria-hidden="true"
    >
      <Glyph size={22} />
    </span>
  )
}

// The Contact section: a short pitch on the left, every contact channel as a tile on the right.
// Links open; plain account names (a WeChat ID, say) are copied when selected.
export function ContactPanel({
  locale,
  headline,
  intro,
  contacts,
  noteHref
}: {
  locale: Locale
  headline: string
  intro: string
  contacts: PanelContact[]
  noteHref: string
}) {
  const t = copy[locale]
  const [copied, setCopied] = useState('')
  const timer = useRef(0)
  const [lead = '', ...rest] = (intro.trim() || t.contactDefaultIntro).split(/\n\s*\n/)

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // Older browsers or plain-HTTP previews: fall back to a temporary text field.
      const field = document.createElement('textarea')
      field.value = value
      field.setAttribute('readonly', '')
      field.style.position = 'fixed'
      field.style.opacity = '0'
      document.body.append(field)
      field.select()
      document.execCommand('copy')
      field.remove()
    }
    window.clearTimeout(timer.current)
    setCopied(key)
    timer.current = window.setTimeout(() => setCopied(''), 1600)
  }

  return (
    <div className="contact-panel">
      <div className="contact-card contact-pitch">
        {headline && (
          <p className="contact-pill">
            <span aria-hidden="true" />
            {headline}
          </p>
        )}
        <div className="contact-lead">
          {lead.split('\n').map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </div>
        {rest.map((paragraph, index) => (
          <p
            key={index}
            className="contact-note"
          >
            {paragraph}
          </p>
        ))}
        <a
          className="button-primary contact-cta"
          href={noteHref}
        >
          <StickyNote
            size={17}
            aria-hidden="true"
          />
          {t.contactLeaveNote}
        </a>
      </div>
      <div className="contact-card contact-channels">
        <p className="contact-channels-label">{t.contactChannels}</p>
        {contacts.length ? (
          <ul className="contact-grid">
            {contacts.map((contact, index) => {
              const view = parseContact(contact.label, contact.url)
              const key = `${index}-${contact.url}`
              const isExternal = view.href?.startsWith('http')
              const body = (
                <>
                  <Icon kind={view.kind} />
                  <span className="contact-text">
                    <span className="contact-name">{contact.label}</span>
                    <span className="contact-value">{copied === key ? t.contactCopied : view.display}</span>
                  </span>
                  {!view.href &&
                    (copied === key ? (
                      <Check
                        className="contact-action"
                        size={16}
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy
                        className="contact-action"
                        size={16}
                        aria-hidden="true"
                      />
                    ))}
                </>
              )
              return (
                <li key={key}>
                  {view.href ? (
                    <a
                      className="contact-tile"
                      href={view.href}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                    >
                      {body}
                    </a>
                  ) : (
                    <button
                      className="contact-tile"
                      type="button"
                      title={t.contactCopy}
                      aria-label={`${contact.label} ${view.display}，${t.contactCopy}`}
                      onClick={() => void copyText(key, view.display)}
                    >
                      {body}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="contact-empty">{t.noContact}</p>
        )}
        <span
          className="sr-only"
          role="status"
        >
          {copied ? t.contactCopied : ''}
        </span>
      </div>
    </div>
  )
}
