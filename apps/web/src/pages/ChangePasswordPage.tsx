import { PASSWORD_MIN } from '@ider/shared'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { Field, FormError } from '@/components/ui/field'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'

export function ChangePasswordPage() {
  const { me, loading, setMe } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (loading) return null
  if (!me) return <Navigate to="/login" replace />

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const oldPassword = String(form.get('old'))
    const newPassword = String(form.get('new'))
    if (newPassword.length < PASSWORD_MIN) return setError(`Password baru minimal ${PASSWORD_MIN} karakter.`)
    if (newPassword !== form.get('repeat')) return setError('Ulangi password baru belum sama.')
    if (newPassword === oldPassword) return setError('Password baru harus beda dari yang lama.')
    setBusy(true)
    setError(null)
    try {
      setMe(await api.changePassword({ oldPassword, newPassword }))
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ada yang error. Coba lagi ya.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell header={!me.mustChangePassword}>
      <div className="mx-auto max-w-sm pt-8">
        <h1 className="text-4xl">Ganti password</h1>
        {me.mustChangePassword && <p className="mt-2 text-muted">Ini login pertamamu. Ganti password awal dulu sebelum lanjut.</p>}
        <form onSubmit={submit} className="mt-8 flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-card">
          <Field label="Password lama" name="old" type="password" autoComplete="current-password" required />
          <Field label="Password baru" name="new" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN}
            hint={`Minimal ${PASSWORD_MIN} karakter.`} />
          <Field label="Ulangi password baru" name="repeat" type="password" autoComplete="new-password" required />
          <FormError message={error} />
          <Button type="submit" size="lg" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan password'}</Button>
        </form>
      </div>
    </PageShell>
  )
}
