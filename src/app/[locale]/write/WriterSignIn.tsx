'use client'

import { useActionState, useState } from 'react'
import { copy, type Locale } from '@/lib/i18n'

type State = { error?: string }

export function WriterSignIn({
  locale,
  action
}: {
  locale: Locale
  action: (state: State, data: FormData) => Promise<State>
}) {
  const t = copy[locale]
  const [state, submit, isPending] = useActionState(action, {})
  // Controlled so a failed attempt keeps the email; React resets uncontrolled fields after each form action.
  const [email, setEmail] = useState('')

  return (
    <form
      className="work-writer-sign-in"
      action={submit}
    >
      <label className="field">
        {t.writerEmail}
        <input
          className="form-input"
          name="email"
          autoComplete="username"
          type="email"
          required
          maxLength={254}
          value={email}
          onChange={event => setEmail(event.target.value)}
        />
      </label>
      <label className="field">
        {t.writerPassword}
        <input
          className="form-input"
          name="password"
          autoComplete="current-password"
          type="password"
          required
          maxLength={1024}
        />
      </label>
      {state.error && (
        <p
          className="error"
          role="alert"
        >
          {state.error}
        </p>
      )}
      <button
        className="button-primary"
        type="submit"
        disabled={isPending}
      >
        {t.writerSignIn}
      </button>
    </form>
  )
}
