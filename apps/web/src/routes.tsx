import { createBrowserRouter } from 'react-router'
import { RequireAuth } from './lib/auth'
import { AdminPage } from './pages/AdminPage'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { LoginPage } from './pages/LoginPage'
import { MapPage } from './pages/MapPage'
import { SavedPage } from './pages/SavedPage'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/ganti-password', element: <ChangePasswordPage /> },
  { path: '/', element: <RequireAuth><MapPage /></RequireAuth> },
  { path: '/tersimpan', element: <RequireAuth><SavedPage /></RequireAuth> },
  { path: '/admin', element: <RequireAuth admin><AdminPage /></RequireAuth> },
  { path: '*', element: <main className="p-6 pt-24 font-display text-2xl">Halaman nggak ketemu</main> },
])
