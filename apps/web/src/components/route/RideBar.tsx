import type { RouteOption } from '@ider/shared'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatDuration, formatKm } from '@/lib/format'

export function RideBar({ option, onStop }: { option: RouteOption; onStop: () => void }) {
  const [unsupported, setUnsupported] = useState(false)

  useEffect(() => {
    if (!('wakeLock' in navigator)) return setUnsupported(true)
    let cancelled = false
    let lock: WakeLockSentinel | null = null
    const acquire = () => navigator.wakeLock.request('screen').then((l) => {
      if (cancelled) void l.release()
      else lock = l
    }, () => { if (!cancelled) setUnsupported(true) })
    // Browser melepas wake lock saat tab disembunyikan, jadi diminta lagi saat tampil.
    const onVisible = () => { if (document.visibilityState === 'visible') void acquire() }
    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [])

  return (
    <section aria-label="Mode gowes"
      className="material-chrome fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md flex-col gap-1 rounded-2xl border border-white/60 p-3 shadow-float">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-geist text-xl font-bold">{formatKm(option.stats.distanceM)}</p>
          <p className="text-xs text-muted">± {formatDuration(option.stats.durationMin)} · tanjakan {option.stats.ascentM} m</p>
        </div>
        <Button size="lg" onClick={onStop}>Selesai</Button>
      </div>
      {unsupported && <p className="text-xs text-muted">Layar bisa mati sendiri, atur dari HP ya.</p>}
    </section>
  )
}
