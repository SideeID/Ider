import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { Field, FormError } from '@/components/ui/field'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'

export function LoginPage() {
  const [params] = useSearchParams()
  const { me, setMe } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (me) return <Navigate to={me.mustChangePassword ? '/ganti-password' : '/'} replace />

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError(null)
    try {
      const user = await api.login({ username: String(form.get('username')), password: String(form.get('password')) })
      setMe(user)
      navigate(user.mustChangePassword ? '/ganti-password' : '/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ada yang error. Coba lagi ya.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell header={false}>
      <div className="mx-auto max-w-sm pt-8">
        <h1 className="text-4xl">Masuk ke Ider</h1>
        <p className="mt-2 text-muted">Akun dibuat lewat undangan admin.</p>
        <form onSubmit={submit} className="mt-8 flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-card">
          <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" required defaultValue={params.get('u') ?? ''} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
          <FormError message={error} />
          <Button type="submit" size="lg" disabled={busy}>{busy ? 'Masuk…' : 'Masuk'}</Button>
        </form>
      </div>
    </PageShell>
  )
}
