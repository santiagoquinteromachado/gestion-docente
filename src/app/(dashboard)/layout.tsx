import type { ReactNode } from 'react';
import Link from 'next/link';
import { SyncStatusBadge } from '@/shared/ui/SyncStatusBadge';
import { LogoutButton } from './LogoutButton';
import { OfflineQueueBridge } from './OfflineQueueBridge';

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <OfflineQueueBridge />

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4 sm:gap-6">
            <Link
              href="/"
              className="flex min-h-12 items-center gap-2.5 rounded-xl px-1 text-xl font-bold tracking-tight text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3B82F6] text-base font-bold text-white">
                MC
              </span>
              <span>Mis Clases</span>
            </Link>

            <nav aria-label="Navegación principal" className="hidden sm:flex items-center gap-2">
              <a
                href="#materias"
                className="flex min-h-12 items-center rounded-xl px-3.5 text-base font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                Materias
              </a>
              <a
                href="#configuracion"
                className="flex min-h-12 items-center rounded-xl px-3.5 text-base font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                Grupos y listas
              </a>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <SyncStatusBadge />
            <LogoutButton />
          </div>
        </div>

        <nav
          aria-label="Navegación móvil"
          className="flex items-center gap-2 border-t border-slate-100 px-4 py-2 sm:hidden"
        >
          <a
            href="#materias"
            className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-slate-100 px-3 text-base font-semibold text-slate-900"
          >
            Materias
          </a>
          <a
            href="#configuracion"
            className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-slate-100 px-3 text-base font-semibold text-slate-900"
          >
            Grupos y listas
          </a>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
