import type { LngLat } from '@ider/shared'

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

export function toGpx(name: string, coords: LngLat[]): string {
  const pts = coords.map(([lon, lat]) => `      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"></trkpt>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Ider" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${escapeXml(name)}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`
}

export function gpxFilename(name: string, date = new Date()): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'rute'
  const ymd = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
  return `ider-${slug}-${ymd}.gpx`
}

export function downloadGpx(name: string, coords: LngLat[]): void {
  const url = URL.createObjectURL(new Blob([toGpx(name, coords)], { type: 'application/gpx+xml' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: gpxFilename(name) })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
