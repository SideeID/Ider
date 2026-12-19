import type { SavedRoute } from '@ider/shared'
import { Download, MapPinned, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/field'
import { api, ApiError } from '@/lib/api'
import { formatKm } from '@/lib/format'
import { downloadGpx } from '@/lib/gpx'

const dateFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export function SavedPage() {
  const navigate = useNavigate()
  const [routes, setRoutes] = useState<SavedRoute[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = () => api.listSaved().then(setRoutes, (e) => setError(e instanceof ApiError ? e.message : 'Gagal memuat.'))
  useEffect(() => { void load() }, [])

  const remove = async (r: SavedRoute) => {
    if (!confirm(`Hapus "${r.name}"?`)) return
    try {
      await api.deleteSaved(r.id)
      setRoutes((rs) => rs?.filter((x) => x.id !== r.id) ?? null)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal menghapus.')
    }
  }

  return (
    <PageShell title="Rute tersimpan">
      <FormError message={error} />
      {routes?.length === 0 && <p className="text-muted">Belum ada rute tersimpan.</p>}
      <ul className="flex flex-col gap-3">
        {routes?.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{r.name}</p>
              <p className="text-sm text-muted">
                {r.kind === 'loop' ? 'Loop' : 'Ke tujuan'} · {r.bike === 'mtb' ? 'MTB' : 'Roadbike'} · {formatKm(r.option.stats.distanceM)} · {dateFmt.format(new Date(r.createdAt))}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => navigate('/', { state: { saved: r } })}><MapPinned className="size-4" aria-hidden />Buka</Button>
              <Button size="sm" variant="secondary" onClick={() => downloadGpx(r.name, r.option.coords)}><Download className="size-4" aria-hidden />GPX</Button>
              <Button size="sm" variant="ghost" aria-label={`Hapus ${r.name}`} onClick={() => remove(r)}><Trash2 className="size-4" aria-hidden /></Button>
            </div>
          </li>
        ))}
      </ul>
    </PageShell>
  )
}
