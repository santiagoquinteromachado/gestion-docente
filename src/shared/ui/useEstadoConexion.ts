'use client';

import { useEffect, useState } from 'react';

/**
 * Hook SSR-safe para detectar si el dispositivo tiene conexión a internet.
 * Inicializa en `true` para evitar mismatch de hidratación y sincroniza con
 * `navigator.onLine` y los eventos `online` / `offline` de `window`.
 */
export function useEstadoConexion(): boolean {
  const [enLinea, setEnLinea] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const actualizarEstado = () => {
      if (typeof navigator !== 'undefined') {
        setEnLinea(navigator.onLine);
      }
    };

    const handleOnline = () => setEnLinea(true);
    const handleOffline = () => setEnLinea(false);

    actualizarEstado();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return enLinea;
}
