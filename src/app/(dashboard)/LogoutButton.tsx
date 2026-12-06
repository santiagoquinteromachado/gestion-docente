'use client';

import { useState } from 'react';
import { signOutAction } from '@/app/(auth)/login/actions';
import { offlineQueue } from '@/shared/supabase/offlineQueue';
import { AulaIcon } from '@/shared/ui/AulaIcons';

function limpiarAlmacenamientoLocalDocente(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const keysToRemove: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key && key.startsWith('gd_')) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignora restricciones de almacenamiento en navegación privada
  }
}

export function LogoutButton() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await offlineQueue.clear();
      limpiarAlmacenamientoLocalDocente();
    } catch {
      // Continuar con el cierre de sesión en servidor
    }

    await signOutAction();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={isSigningOut}
        className="w-full md:w-auto min-h-12 px-gutter-xl py-gutter-md rounded-lg md:rounded-md bg-absent-red-bg text-on-absent-red-bg inline-flex items-center justify-center gap-gutter-sm font-label text-label-lg transition-opacity duration-state-change hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <AulaIcon name="logout" className="w-5 h-5 shrink-0" />
        <span>{isSigningOut ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
      </button>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-gutter-lg"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirmar-logout-titulo"
        >
          <div className="w-full max-w-sm rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-xl shadow-xl flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h2
                id="confirmar-logout-titulo"
                className="font-headline text-title-lg text-light-on-surface"
              >
                ¿Cerrar sesión?
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Se cerrará tu sesión y se limpiarán los datos locales temporales de este dispositivo.
              </p>
            </div>

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                disabled={isSigningOut}
                onClick={() => setConfirmOpen(false)}
                className="min-h-12 px-gutter-md py-gutter-sm rounded-md font-label text-label-lg text-light-on-surface hover:bg-light-surface-container disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSigningOut}
                onClick={() => void handleLogout()}
                className="min-h-12 px-gutter-lg py-gutter-sm rounded-md bg-absent-red text-light-on-error font-label text-label-lg hover:opacity-95 disabled:opacity-60"
              >
                {isSigningOut ? 'Saliendo...' : 'Cerrar sesión'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
