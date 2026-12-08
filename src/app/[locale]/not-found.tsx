import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="page-heading">
      <span className="eyebrow">404 / ARCHIVE</span>
      <h1>Not found</h1>
      <Link
        className="text-link"
        href="/zh"
      >
        Back to home →
      </Link>
    </div>
  )
}
