import Link from 'next/link'

// Rendered outside a known locale, so it carries both languages.
export default function NotFound() {
  return (
    <div className="page-heading not-found">
      <h1 className="page-title">找不到这个页面</h1>
      <p lang="en">This page could not be found.</p>
      <Link
        className="text-link"
        href="/zh"
      >
        回到首页
      </Link>
    </div>
  )
}
