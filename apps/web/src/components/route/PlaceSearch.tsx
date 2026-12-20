import { Search } from 'lucide-react'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import { combinePhotonResults, parsePhoton, photonUrls, type Place } from '@/lib/photon'
import { cn } from '@/lib/utils'

export function PlaceSearch({ onPick, initialQuery }: { onPick: (place: Place) => void; initialQuery?: string }) {
  const id = useId()
  const [q, setQ] = useState(initialQuery ?? '')
  const [results, setResults] = useState<Place[]>([])
  const [active, setActive] = useState(-1)
  const [open, setOpen] = useState(!!initialQuery)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const query = q.trim()
    if (query.length < 3) return setResults([])
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const results = await Promise.allSettled(photonUrls(query).map(async (url) => {
          const res = await fetch(url, { signal: ctrl.signal })
          if (!res.ok) throw new Error(String(res.status))
          return parsePhoton(await res.json())
        }))
        if (ctrl.signal.aborted) return
        const combined = combinePhotonResults(results)
        setResults(combined.places)
        setActive(-1)
        setFailed(combined.failed)
      } catch (e) {
        if (!ctrl.signal.aborted) setFailed(true)
      }
    }, 300)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [q])

  const choose = (p: Place) => {
    onPick(p)
    setQ(p.label)
    setOpen(false)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      const n = results.length
      if (n) setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + n) % n)
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault()
      choose(results[active])
    } else if (e.key === 'Escape') setOpen(false)
  }

  const showList = open && results.length > 0
  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={`${id}-q`} className="text-sm font-medium">Cari tempat tujuan</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          id={`${id}-q`}
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          placeholder="mis. Pantai Boom"
          className="pl-9"
          value={q}
          onChange={(e) => { setQ(e.currentTarget.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
        />
      </div>
      {failed && <p className="text-xs text-[#c13c3b]">Pencarian lagi bermasalah. Tap peta aja ya.</p>}
      <ul id={`${id}-list`} role="listbox" hidden={!showList}
        className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-elevated">
        {results.map((p, i) => (
          <li
            key={`${p.label}-${i}`}
            id={`${id}-opt-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => { e.preventDefault(); choose(p) }}
            className={cn('cursor-pointer rounded-lg px-3 py-2.5 text-sm', i === active ? 'bg-tint-sand' : 'hover:bg-paper-alt')}
          >
            {p.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
