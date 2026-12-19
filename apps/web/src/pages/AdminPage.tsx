import { PASSWORD_MIN, type AdminUser } from '@ider/shared'
import { Shuffle, UserPlus } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { randomPassword, ShareCard, UserList } from '@/components/admin/UserList'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { Field, FormError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'

export function AdminPage() {
  const { me } = useAuth()
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [invited, setInvited] = useState<{ username: string; password: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  useEffect(() => {
    api.adminUsers().then(setUsers, (e) => setListError(e instanceof ApiError ? e.message : 'Gagal memuat daftar user.'))
  }, [])

  const invite = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const created = await api.invite({ username, password })
      setUsers((list) => (list ? [created, ...list] : [created]))
      setInvited({ username: created.username, password })
      setUsername('')
      setPassword('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengundang user.')
    } finally {
      setBusy(false)
    }
  }

  const updateUser = (updated: AdminUser) => setUsers((list) => list?.map((u) => (u.id === updated.id ? updated : u)) ?? null)

  return (
    <PageShell title="Admin">
      <div className="flex flex-col gap-8">
        <section aria-label="Undang pengguna" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-card">
          <h2 className="text-xl">Undang pengguna</h2>
          <form onSubmit={invite} className="flex flex-col gap-4">
            <Field
              label="Username"
              name="username"
              autoCapitalize="none"
              autoComplete="off"
              placeholder="mis. budi"
              required
              value={username}
              onChange={(e) => setUsername(e.currentTarget.value)}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="invite-password" className="text-sm font-medium text-ink">Password awal</label>
              <div className="flex gap-2">
                <Input
                  id="invite-password"
                  autoComplete="off"
                  minLength={PASSWORD_MIN}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                />
                <Button type="button" variant="secondary" onClick={() => setPassword(randomPassword())}>
                  <Shuffle className="size-4" aria-hidden />Acak
                </Button>
              </div>
            </div>
            <FormError message={error} />
            <Button type="submit" disabled={busy}>
              <UserPlus className="size-4" aria-hidden />{busy ? 'Mengundang…' : 'Undang'}
            </Button>
          </form>
          {invited && <ShareCard username={invited.username} password={invited.password} kind="invite" onClose={() => setInvited(null)} />}
        </section>
        <section aria-label="Daftar pengguna" className="flex flex-col gap-3">
          <h2 className="text-xl">Daftar pengguna</h2>
          <FormError message={listError} />
          {users && me && <UserList users={users} currentUserId={me.id} onUpdated={updateUser} />}
        </section>
      </div>
    </PageShell>
  )
}
