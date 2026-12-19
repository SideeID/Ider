import { INTENT_MAX_CHARS, type Bike, type Intent, type Preference } from '@ider/shared'
import { ArrowUp, MessageSquareText } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'

const PREF_LABEL: Record<Preference, (bike?: Bike) => string> = {
  short: () => 'Terpendek',
  trail_or_main: (bike) => (bike === 'road' ? 'Paling mulus' : 'Jalan kecil'),
  easy: () => 'Santai',
}

function intentRows(intent: Intent): [string, string][] {
  const rows: [string, string][] = [['Mode', intent.destinationQuery ? 'Ke tujuan' : intent.mode === 'loop' ? 'Loop' : 'Ke tujuan']]
  if (intent.distanceKm !== undefined) rows.push(['Jarak', `${intent.distanceKm} km`])
  if (intent.bike) rows.push(['Sepeda', intent.bike === 'mtb' ? 'MTB' : 'Roadbike'])
  const pref = intent.avoidClimbs ? 'easy' : intent.preference
  if (pref) rows.push(['Preferensi', PREF_LABEL[pref](intent.bike)])
  if (intent.destinationQuery) rows.push(['Tujuan', intent.destinationQuery])
  if (intent.note) rows.push(['Catatan', intent.note])
  return rows
}

export function IntentBox({ onApply }: { onApply: (intent: Intent) => void }) {
  const [text, setText] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  const [draft, setDraft] = useState<{ intent: Intent; remaining: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const q = text.trim()
    if (!q || busy) return
    setSent(q)
    setDraft(null)
    setError(null)
    setBusy(true)
    try {
      const res = await api.intent(q)
      setDraft(res)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ada yang error. Coba lagi ya.')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setSent(null)
    setDraft(null)
    setError(null)
  }

  const apply = () => {
    if (!draft) return
    onApply(draft.intent)
    setText('')
    reset()
  }

  return (
    <section aria-label="Bantu isi rencana dengan AI" className="flex flex-col gap-2">
      <p className="text-xs font-medium text-muted">Atau ketik rencana singkat</p>
      <form onSubmit={submit} className="flex gap-2">
        <div className="relative flex-1">
          <MessageSquareText className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            aria-label="Mau gowes kayak gimana?"
            placeholder="mis. santai 15 km datar"
            maxLength={INTENT_MAX_CHARS}
            className="pl-9"
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
            disabled={busy}
          />
        </div>
        <Button type="submit" size="icon" aria-label="Kirim" disabled={busy || !text.trim()}>
          <ArrowUp className="size-4" aria-hidden />
        </Button>
      </form>
      {sent && (
        <div className="flex flex-col gap-2">
          <p className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-brand px-3.5 py-2 text-sm text-ink">{sent}</p>
          <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-3 shadow-sm">
            {busy && <p className="text-sm text-muted">Lagi dipahami…</p>}
            {draft && (
              <>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink">Menunggu konfirmasi</span>
                  <span className="text-muted">sisa {draft.remaining} hari ini</span>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  {intentRows(draft.intent).map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-muted">{k}</dt>
                      <dd className="font-medium text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="flex gap-2">
                  <Button type="button" size="sm" onClick={apply}>Pakai</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={reset}>Batal</Button>
                </div>
              </>
            )}
            <FormError message={error} />
          </div>
        </div>
      )}
    </section>
  )
}
