import { Bike, Bookmark, LogOut, Shield, User } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'

function MenuItem({ icon, children, onClick, to }: { icon: ReactNode; children: ReactNode; onClick?: () => void; to?: string }) {
  const cls = 'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium text-ink transition-colors hover:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta'
  const close = () => document.getElementById('menu-akun')?.hidePopover()
  return to
    ? <Link to={to} className={cls} onClick={close}>{icon}{children}</Link>
    : <button type="button" className={cls} onClick={() => { onClick?.(); close() }}>{icon}{children}</button>
}

export function AppHeader({ children }: { children?: ReactNode }) {
  const { me, setMe, logout } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  const toggleBike = async () => {
    if (!me || busy) return
    setBusy(true)
    try {
      setMe(await api.updateMe({ bikeDefault: me.bikeDefault === 'mtb' ? 'road' : 'mtb' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6">
      <nav className="pointer-events-auto relative mx-auto flex h-[52px] max-w-5xl items-center justify-between gap-3 rounded-2xl border border-white/75 ps-2 pe-1.5 shadow-[0_10px_36px_oklch(0.316_0.018_46/0.1)]">
        <div aria-hidden className="absolute inset-0 -z-10 rounded-2xl bg-card/[0.88] backdrop-blur-[18px] backdrop-saturate-150" />
        <Link to="/" className="group flex items-center gap-2 rounded-xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta">
          <span className="flex size-9 items-center justify-center rounded-[10px] bg-brand">
            <Bike className="size-5 text-ink" strokeWidth={2.2} aria-hidden />
          </span>
          <span className="font-geist text-[18px] font-bold leading-none tracking-[-0.03em] text-ink group-hover:text-terracotta">Ider</span>
        </Link>
        {children}
        {me && (
          <>
            <button
              type="button"
              popoverTarget="menu-akun"
              aria-label="Menu akun"
              className="flex size-11 items-center justify-center rounded-xl text-ink transition-colors hover:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
            >
              <User className="size-5" aria-hidden />
            </button>
            <div
              id="menu-akun"
              popover="auto"
              className="material-chrome fixed inset-auto right-3 top-[68px] m-0 w-64 rounded-2xl border border-white/60 p-2 text-ink shadow-elevated sm:right-6"
            >
              <p className="px-3 pb-2 pt-1 text-xs text-muted">Masuk sebagai <b className="text-ink">{me.username}</b></p>
              <MenuItem to="/tersimpan" icon={<Bookmark className="size-4" aria-hidden />}>Rute tersimpan</MenuItem>
              {me.role === 'admin' && <MenuItem to="/admin" icon={<Shield className="size-4" aria-hidden />}>Admin</MenuItem>}
              <MenuItem onClick={toggleBike} icon={<Bike className="size-4" aria-hidden />}>
                Sepeda default: {me.bikeDefault === 'mtb' ? 'MTB' : 'Road'}
              </MenuItem>
              <MenuItem
                onClick={async () => { await logout(); navigate('/login', { replace: true }) }}
                icon={<LogOut className="size-4" aria-hidden />}
              >
                Keluar
              </MenuItem>
            </div>
          </>
        )}
      </nav>
    </header>
  )
}
