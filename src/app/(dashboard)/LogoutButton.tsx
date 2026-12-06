'use client';

import { useState } from 'react';
import { signOutAction } from '@/app/(auth)/login/actions';
import { offlineQueue } from '@/shared/supabase/offlineQueue';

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
    <button
      type="button"
      onClick={handleLogout}
      disabled={isSigningOut}
      className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isSigningOut ? 'Saliendo...' : 'Cerrar sesión'}
    </button>
  );
}
