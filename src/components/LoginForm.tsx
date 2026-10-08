'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { copy, type Locale } from '@/lib/i18n'

export function LoginForm({ locale, next }: { locale: Locale; next: string }) {
  const t = copy[locale]
  const router = useRouter()
  const [error, setError] = useState('')
  const [isBusy, setBusy] = useState(false)
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), password: form.get('password') })
      })
      if (!response.ok) throw new Error()
      router.push(next)
      router.refresh()
    } catch {
      setError(t.loginError)
      setBusy(false)
    }
  }
  return (
    <div className="auth-box">
      <span className="eyebrow">PRIVATE ACCESS</span>
      <h1>{t.loginTitle}</h1>
      <form onSubmit={submit}>
        <label className="field">
          {t.email}
          <input
            className="form-input"
            type="email"
            name="email"
            required
            autoComplete="username"
          />
        </label>
        <label className="field">
          {t.password}
          <input
            className="form-input"
            type="password"
            name="password"
            required
            autoComplete="current-password"
          />
        </label>
        {error && (
          <p
            className="error"
            role="alert"
          >
            {error}
          </p>
        )}
        <button
          className="button-primary"
          type="submit"
          disabled={isBusy}
        >
          {t.login}
        </button>
      </form>
    </div>
  )
}
