import { redirect, notFound } from 'next/navigation'
import { AdminDashboard } from '@/components/AdminDashboard'
import { isAuthenticated } from '@/lib/auth'
import { database, getHeroSlides, getProfile, listEntries, listProjects } from '@/lib/db'
import { isLocale } from '@/lib/i18n'

export const metadata = { robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
async function loadAdminData() {
  const [entries, projects, profile, heroSlides, media] = await Promise.all([
    listEntries({ all: true }),
    listProjects(true),
    getProfile(),
    getHeroSlides(),
    (await database())
      .collection('media')
      .find({})
      .sort({ createdAt: -1 })
      .limit(40)
      .project({ url: 1, name: 1 })
      .toArray()
  ])
  return { entries, projects, profile, heroSlides, media }
}
export default async function Admin({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  if (!(await isAuthenticated())) redirect(`/${locale}/login?next=/${locale}/admin`)
  let data: Awaited<ReturnType<typeof loadAdminData>>
  try {
    data = await loadAdminData()
  } catch {
    return (
      <div
        className="notice"
        style={{ marginTop: 60 }}
      >
        {locale === 'zh'
          ? '无法连接数据库。请检查 MONGODB_URI 与网络访问设置。'
          : 'Database unavailable. Check MONGODB_URI and network access.'}
      </div>
    )
  }
  return (
    <AdminDashboard
      locale={locale}
      initialEntries={data.entries}
      initialProjects={data.projects}
      initialProfile={data.profile}
      initialHeroSlides={data.heroSlides}
      media={data.media.map(item => ({ id: item._id.toString(), url: item.url as string, name: item.name as string }))}
    />
  )
}
