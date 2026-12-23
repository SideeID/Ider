import { PASSWORD_MIN, type AdminUser } from '@ider/shared'
import { Check, Copy, KeyRound, Shuffle, UserCheck, UserX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
// Byte di atas batas ini dibuang supaya peluang tiap karakter sama.
const MAX_BYTE = 256 - (256 % ALPHABET.length)
const dateFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export function randomPassword(len = 10): string {
  const chars: string[] = []
  const buf = new Uint8Array(len * 2)
  while (chars.length < len) {
    crypto.getRandomValues(buf)
    for (const b of buf) {
      if (b < MAX_BYTE) chars.push(ALPHABET[b % ALPHABET.length]!)
      if (chars.length === len) break
    }
  }
  return chars.join('')
}

export function shareMessage(username: string, password: string, kind: 'invite' | 'reset'): { link: string; text: string } {
  const link = `${location.origin}/login?u=${encodeURIComponent(username)}`
  const intro = kind === 'invite' ? 'Halo! Kamu diundang ke Ider.' : 'Password akun Ider kamu sudah direset.'
  return {
    link,
    text: `${intro}\nBuka: ${link}\nUsername: ${username}\nPassword awal: ${password}\nNanti kamu diminta ganti password waktu pertama masuk.`,
  }
}

export function ShareCard({ username, password, kind, onClose }: {
  username: string
  password: string
  kind: 'invite' | 'reset'
  onClose?: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  const { link, text } = shareMessage(username, password, kind)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setManual(false)
    } catch {
      setManual(true)
    }
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-brand-deep bg-tint-sand p-4">
      <p className="text-sm font-semibold">{kind === 'invite' ? `Undangan untuk ${username}` : `Password baru untuk ${username}`}</p>
      <p className="break-all text-xs text-muted">{link}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={copy}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? 'Disalin' : 'Salin pesan'}
        </Button>
        {onClose && <Button type="button" size="sm" variant="ghost" onClick={onClose}>Tutup</Button>}
      </div>
      {manual && (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-muted">Gagal menyalin otomatis. Salin teks ini manual:</p>
          <textarea readOnly rows={5} value={text} className="w-full rounded-lg border border-border bg-card p-2.5 font-mono text-xs text-ink" />
        </div>
      )}
    </div>
  )
}

function userStatus(u: AdminUser): { label: string; cls: string } {
  if (u.disabled) return { label: 'Nonaktif', cls: 'bg-tint-rose' }
  if (u.mustChangePassword) return { label: 'Belum ganti password', cls: 'bg-tint-peach' }
  return { label: 'Aktif', cls: 'bg-tint-mint' }
}

function UserCard({ user, isSelf, onUpdated }: { user: AdminUser; isSelf: boolean; onUpdated: (u: AdminUser) => void }) {
  const [resetOpen, setResetOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [resetShare, setResetShare] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const status = userStatus(user)

  const submitReset = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const updated = await api.resetUser(user.id, password)
      onUpdated(updated)
      setResetShare(password)
      setPassword('')
      setResetOpen(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal reset password.')
    } finally {
      setBusy(false)
    }
  }

  const toggleDisabled = async () => {
    const next = !user.disabled
    if (!confirm(`${next ? 'Nonaktifkan' : 'Aktifkan'} "${user.username}"?`)) return
    setBusy(true)
    setError(null)
    try {
      onUpdated(await api.setDisabled(user.id, next))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengubah status.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-semibold">{user.username}</p>
            <span className="rounded-full bg-paper-alt px-2 py-0.5 text-xs text-muted">{user.role === 'admin' ? 'Admin' : 'User'}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>
          </div>
          <p className="mt-0.5 text-xs text-muted">Dibuat {dateFmt.format(new Date(user.createdAt))}</p>
        </div>
        {!isSelf && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => { setResetOpen((v) => !v); setResetShare(null); setError(null) }}>
              <KeyRound className="size-4" aria-hidden />Reset password
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={toggleDisabled}>
              {user.disabled ? <UserCheck className="size-4" aria-hidden /> : <UserX className="size-4" aria-hidden />}
              {user.disabled ? 'Aktifkan' : 'Nonaktifkan'}
            </Button>
          </div>
        )}
      </div>
      {resetOpen && (
        <form onSubmit={submitReset} className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label={`Password baru untuk ${user.username}`}
            placeholder={`Minimal ${PASSWORD_MIN} karakter`}
            minLength={PASSWORD_MIN}
            required
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setPassword(randomPassword())}>
              <Shuffle className="size-4" aria-hidden />Acak
            </Button>
            <Button type="submit" disabled={busy}>Simpan</Button>
          </div>
        </form>
      )}
      {resetShare && <ShareCard username={user.username} password={resetShare} kind="reset" onClose={() => setResetShare(null)} />}
      <FormError message={error} />
    </li>
  )
}

export function UserList({ users, currentUserId, onUpdated }: {
  users: AdminUser[]
  currentUserId: number
  onUpdated: (u: AdminUser) => void
}) {
  if (users.length === 0) return <p className="text-muted">Belum ada pengguna.</p>
  return (
    <ul className="flex flex-col gap-3">
      {users.map((u) => <UserCard key={u.id} user={u} isSelf={u.id === currentUserId} onUpdated={onUpdated} />)}
    </ul>
  )
}
