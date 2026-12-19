import { SAVED_NAME_MAX, type Bike, type RouteKind, type RouteOption } from '@ider/shared'
import { Bike as BikeIcon, Bookmark, Download } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'
import { downloadGpx } from '@/lib/gpx'

export function SelectedActions({ option, returnOption, kind, bike, defaultName, onRide }: {
  option: RouteOption
  returnOption?: RouteOption | null
  kind: RouteKind
  bike: Bike
  defaultName: string
  onRide: () => void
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
      <div className="grid grid-cols-3 gap-2">
        <Button variant="secondary" onClick={() => setNaming((v) => !v)} aria-expanded={naming} disabled={saved}>
          <Bookmark className="size-4" aria-hidden />{saved ? 'Tersimpan' : 'Simpan'}
        </Button>
        <Button variant="secondary" onClick={() => downloadGpx(defaultName, coords)}>
          <Download className="size-4" aria-hidden />GPX
        </Button>
        <Button onClick={onRide}><BikeIcon className="size-4" aria-hidden />Gowes</Button>
      </div>
      {naming && (
        <form onSubmit={save} className="flex gap-2">
          <Input name="name" aria-label="Nama rute" defaultValue={defaultName} maxLength={SAVED_NAME_MAX} required autoFocus />
          <Button type="submit" disabled={busy}>Simpan</Button>
        </form>
      )}
      <FormError message={error} />
    </div>
  )
}
