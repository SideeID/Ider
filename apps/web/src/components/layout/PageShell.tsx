import type { ReactNode } from 'react'
import { AppHeader } from './AppHeader'

const WASH = 'radial-gradient(ellipse 70% 55% at 50% 0%, oklch(0.894 0.132 91.5 / 0.45), transparent 70%)'

export function PageShell({ children, title, header = true }: { children: ReactNode; title?: string; header?: boolean }) {
  return (
    <div className="page-texture relative min-h-full">
      <a href="#konten" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:shadow-card">
        Lewati ke konten
      </a>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-96" style={{ background: WASH }} />
      {header && <AppHeader />}
      <main id="konten" className="relative mx-auto w-full max-w-3xl px-4 pb-16 pt-24 sm:px-6">
        {title && <h1 className="mb-6 text-3xl sm:text-4xl">{title}</h1>}
        {children}
      </main>
    </div>
  )
}
