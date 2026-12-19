import { createBrowserRouter } from 'react-router'
import { Playground } from './pages/Playground'

const Placeholder = ({ name }: { name: string }) => <main className="p-6 font-display text-2xl">{name}</main>

export const ROUTES = {
  login: '/login',
  changePassword: '/ganti-password',
  home: '/',
  saved: '/tersimpan',
  admin: '/admin',
} as const

export const router = createBrowserRouter([
  { path: ROUTES.login, element: <Placeholder name="Login" /> },
  { path: ROUTES.changePassword, element: <Placeholder name="Ganti password" /> },
  { path: ROUTES.home, element: <Playground /> },
  { path: ROUTES.saved, element: <Placeholder name="Tersimpan" /> },
  { path: ROUTES.admin, element: <Placeholder name="Admin" /> },
])
