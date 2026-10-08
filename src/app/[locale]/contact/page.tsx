import { ArrowUpRight } from 'lucide-react'
import { notFound } from 'next/navigation'
import { getProfile } from '@/lib/db'
import { copy, isLocale } from '@/lib/i18n'

export default async function Contact({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = copy[locale]
  let contacts: { label: string; url: string }[] = []
  try {
    contacts = (await getProfile())?.contacts ?? []
  } catch {
    /* Initial setup */
  }
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">05 / CONTACT</span>
        <h1 className="page-title">{t.sayHello}</h1>
        <p>{contacts.length ? t.contact : t.noContact}</p>
      </div>
      <div className="contact-list">
        {contacts.map(item => (
          <a
            href={item.url}
            key={item.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {item.label}
            <ArrowUpRight size={20} />
          </a>
        ))}
      </div>
    </>
  )
}
