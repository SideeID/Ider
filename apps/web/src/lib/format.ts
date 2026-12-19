const km = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

export const formatKm = (m: number) => `${km.format(Math.round(m / 100) / 10)} km`

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  if (!h) return `${m} mnt`
  return m ? `${h} j ${m} mnt` : `${h} j`
}
