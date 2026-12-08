'use client';

import { useEffect, useState } from 'react';
import { AulaIcon } from '@/shared/ui/AulaIcons';

export function SyncManualButton() {
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleFlushed = (event: Event) => {
      const customEvent = event as CustomEvent<{ ok?: number }>;
      const sincronizados = customEvent.detail?.ok ?? 0;
      if (sincronizados > 0) {
        setMensaje(
          `${sincronizados} ${sincronizados === 1 ? 'registro sincronizado' : 'registros sincronizados'}.`,
        );
      }
    };

    window.addEventListener('gd:offline-queue-flushed', handleFlushed);
    return () => {
      window.removeEventListener('gd:offline-queue-flushed', handleFlushed);
    };
  }, []);

  function handleSyncClick() {
    if (typeof window === 'undefined') {
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setMensaje('Sin conexión a internet. Se enviará al reconectar.');
      return;
    }

    setMensaje('Sincronización solicitada.');
    window.dispatchEvent(new CustomEvent('gd:offline-queue-flush'));
  }

  return (
    <div className="flex flex-col items-stretch sm:items-end gap-gutter-xs shrink-0">
      <button
        type="button"
        onClick={handleSyncClick}
        className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container"
      >
        <AulaIcon name="cloud_upload" className="w-5 h-5 text-light-primary" />
        <span>Sincronizar ahora</span>
      </button>
      {mensaje ? (
        <span
          role="status"
          className="font-label text-label-sm text-light-on-surface-variant text-right"
        >
          {mensaje}
        </span>
      ) : null}
    </div>
  );
}
