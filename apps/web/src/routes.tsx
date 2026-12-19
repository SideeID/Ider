import { createBrowserRouter } from 'react-router'
import { RequireAuth } from './lib/auth'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { LoginPage } from './pages/LoginPage'
import { Playground } from './pages/Playground'

const Placeholder = ({ name }: { name: string }) => <main className="p-6 pt-24 font-display text-2xl">{name}</main>

export const ROUTES = {
  login: '/login',
  changePassword: '/ganti-password',
  home: '/',
  saved: '/tersimpan',
  admin: '/admin',
} as const

export const router = createBrowserRouter([
  { path: ROUTES.login, element: <LoginPage /> },
  { path: ROUTES.changePassword, element: <ChangePasswordPage /> },
  { path: ROUTES.home, element: <RequireAuth><Playground /></RequireAuth> },
  { path: ROUTES.saved, element: <RequireAuth><Placeholder name="Tersimpan" /></RequireAuth> },
  { path: ROUTES.admin, element: <RequireAuth admin><Placeholder name="Admin" /></RequireAuth> },
  { path: '*', element: <Placeholder name="Halaman nggak ketemu" /> },
])
