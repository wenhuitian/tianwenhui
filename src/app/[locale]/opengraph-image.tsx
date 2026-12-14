import { ImageResponse } from 'next/og'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#ffffff',
        color: '#111318',
        display: 'flex',
        flexDirection: 'column',
        padding: 80,
        justifyContent: 'space-between',
        fontFamily: 'Arial, sans-serif'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 27, fontWeight: 700 }}>
        <span
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            background: '#2443b0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <span style={{ width: 15, height: 15, borderRadius: 8, background: '#dceca5' }} />
        </span>{' '}
        PERSONAL ARCHIVE
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 80, fontWeight: 700, lineHeight: 1.1 }}>
        <span>Work, ideas</span>
        <span>&amp; life.</span>
      </div>
      <div style={{ height: 12, width: 270, background: '#2443b0' }} />
    </div>,
    size
  )
}
