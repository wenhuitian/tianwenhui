'use client'

import { useEffect, useState } from 'react'
import { BUDDY_STATE_EVENT, BUDDY_TOGGLE_EVENT } from '@/lib/client-keys'
import { copy, type Locale } from '@/lib/i18n'

// Footer switch for the pixel buddy, so it can be called without a keyboard.
export function BuddyToggle({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const [isOn, setOn] = useState(false)

  useEffect(() => {
    const onState = (event: Event) => setOn(Boolean((event as CustomEvent<boolean>).detail))
    window.addEventListener(BUDDY_STATE_EVENT, onState)
    return () => window.removeEventListener(BUDDY_STATE_EVENT, onState)
  }, [])

  return (
    <button
      className="buddy-toggle"
      type="button"
      aria-pressed={isOn}
      onClick={() => window.dispatchEvent(new Event(BUDDY_TOGGLE_EVENT))}
    >
      <span
        className="buddy-toggle-icon"
        aria-hidden="true"
      />
      {isOn ? t.buddyHide : t.buddyShow}
      <kbd>{t.buddyKey}</kbd>
    </button>
  )
}
