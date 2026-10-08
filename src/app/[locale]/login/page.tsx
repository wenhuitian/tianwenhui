import { redirect } from 'next/navigation'
import { isAuthenticated } from '@/lib/auth'
import { isLocale } from '@/lib/i18n'
import { LoginForm } from '@/components/LoginForm'

export const metadata = { robots: { index: false, follow: false } }
export default async function Login({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ next?: string }>
}) {
  const { locale } = await params
  if (!isLocale(locale)) redirect('/zh/login')
  const { next } = await searchParams
  const destination = next?.startsWith(`/${locale}/admin`) || next?.startsWith(`/${locale}/me`) ? next : `/${locale}/me`
  if (await isAuthenticated()) redirect(destination)
  return (
    <LoginForm
      locale={locale}
      next={destination}
    />
  )
}
