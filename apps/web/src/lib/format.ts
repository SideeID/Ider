import type { Bike, Preference } from '@ider/shared'

const km = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

const dateFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatDate = (iso: string) => dateFmt.format(new Date(iso))
export const formatKm = (m: number) => `${km.format(Math.round(m / 100) / 10)} km`

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  if (!h) return `${m} mnt`
  return m ? `${h} j ${m} mnt` : `${h} j`
}

export function preferenceLabel(pref: Preference, bike?: Bike): string {
  if (pref === 'short') return 'Terpendek'
  if (pref === 'easy') return 'Santai'
  return bike === 'road' ? 'Paling mulus' : 'Jalan kecil'
}
