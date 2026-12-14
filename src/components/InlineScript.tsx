'use client'

// A script that runs once while the server HTML is parsed. On the client React would otherwise try to
// create it again and warn; as text/plain it is inert there. Pattern from the Next.js guide
// "Preventing flash before hydration".
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
