import { SAVED_NAME_MAX, type Bike, type RouteKind, type RouteOption } from '@ider/shared'
import { Bike as BikeIcon, Bookmark, Download } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'
import { downloadGpx } from '@/lib/gpx'

export function SelectedActions({ option, returnOption, kind, bike, defaultName, onRide, compact }: {
  option: RouteOption
  returnOption?: RouteOption | null
  kind: RouteKind
  bike: Bike
  defaultName: string
  onRide: () => void
  compact?: boolean
}) {
  const [naming, setNaming] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const coords = returnOption ? [...option.coords, ...returnOption.coords.slice(1)] : option.coords

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get('name')).trim()
    setBusy(true)
    setError(null)
    try {
      await api.saveRoute({ name, kind, bike, option })
      setSaved(true)
      setNaming(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menyimpan. Coba lagi ya.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className={compact ? 'flex flex-col gap-2 sm:flex-row sm:items-center' : 'flex flex-col gap-2'}>
        {naming && compact && (
          <form onSubmit={save} className="flex gap-1.5 sm:w-64">
            <Input name="name" aria-label="Nama rute" defaultValue={defaultName} maxLength={SAVED_NAME_MAX} required autoFocus className="h-10 min-w-0 flex-1 px-3" />
            <Button type="submit" size="sm" disabled={busy} className="h-10 shrink-0 px-3">Simpan</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setNaming(false)} className="h-10 shrink-0 px-2.5">Batal</Button>
          </form>
        )}
        <div className={compact ? 'flex shrink-0 items-center gap-2' : 'grid grid-cols-3 gap-2'}>
          {!(naming && compact) && (
            <Button
              variant={naming ? 'ghost' : 'secondary'}
              size={compact ? 'sm' : 'default'}
              className={compact ? 'h-10 px-3.5' : 'px-2.5'}
              onClick={() => setNaming((v) => !v)}
              aria-expanded={naming}
              disabled={saved}
            >
              <Bookmark className="size-4 shrink-0" aria-hidden />
              {saved ? 'Tersimpan' : naming ? 'Batal' : 'Simpan'}
            </Button>
          )}
          <Button
            variant="secondary"
            size={compact ? 'sm' : 'default'}
            className={compact ? 'h-10 px-3.5' : 'px-2.5'}
            onClick={() => downloadGpx(defaultName, coords)}
          >
            <Download className="size-4 shrink-0" aria-hidden />GPX
          </Button>
          <Button
            size={compact ? 'sm' : 'default'}
            className={compact ? 'h-10 px-4' : 'px-2.5'}
            onClick={onRide}
          >
            <BikeIcon className="size-4 shrink-0" aria-hidden />Gowes
          </Button>
        </div>
        {naming && !compact && (
          <form onSubmit={save} className="flex gap-2">
            <Input name="name" aria-label="Nama rute" defaultValue={defaultName} maxLength={SAVED_NAME_MAX} required autoFocus />
            <Button type="submit" disabled={busy} className="shrink-0">Simpan</Button>
          </form>
        )}
      </div>
      <FormError message={error} />
    </div>
  )
}
