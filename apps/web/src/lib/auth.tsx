import type { Me } from '@ider/shared'
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { api, ApiError } from './api'

interface AuthState {
  me: Me | null
  loading: boolean
  setMe: (me: Me | null) => void
  refresh: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      setMe(await api.me())
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) console.error(e)
      setMe(null)
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(async () => {
    await api.logout().catch(() => {})
    setMe(null)
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  return <AuthContext value={{ me, loading, setMe, refresh, logout }}>{children}</AuthContext>
}

export function useAuth(): AuthState {
  const ctx = use(AuthContext)
  if (!ctx) throw new Error('useAuth di luar AuthProvider')
  return ctx
}

export function RequireAuth({ admin, children }: { admin?: boolean; children: ReactNode }) {
  const { me, loading } = useAuth()
  const location = useLocation()
  if (loading) return null
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (me.mustChangePassword) return <Navigate to="/ganti-password" replace />
  if (admin && me.role !== 'admin') return <Navigate to="/" replace />
  return children
}
