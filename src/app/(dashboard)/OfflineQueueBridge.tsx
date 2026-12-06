'use client';

import { useEffect } from 'react';
import { offlineQueue } from '@/shared/supabase/offlineQueue';

function emitQueueCount(count: number): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(
    new CustomEvent('gd:offline-queue-count', {
      detail: { count },
    }),
  );
}

export function OfflineQueueBridge() {
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    let activo = true;

    void offlineQueue.getPendingCount().then((count) => {
      if (activo) {
        emitQueueCount(count);
      }
    });

    const unsubscribe = offlineQueue.onStatusChange((count) => {
      if (activo) {
        emitQueueCount(count);
      }
    });

    const flushAndNotify = async () => {
      const result = await offlineQueue.flush();
      if (activo && result.ok > 0) {
        window.dispatchEvent(
          new CustomEvent('gd:offline-queue-flushed', {
            detail: result,
          }),
        );
      }
    };

    const handleFlush = () => {
      void flushAndNotify();
    };

    window.addEventListener('gd:offline-queue-flush', handleFlush);
    window.addEventListener('online', handleFlush);

    if (typeof navigator !== 'undefined' && navigator.onLine) {
      void flushAndNotify();
    }

    return () => {
      activo = false;
      unsubscribe();
      window.removeEventListener('gd:offline-queue-flush', handleFlush);
      window.removeEventListener('online', handleFlush);
    };
  }, []);

  return null;
}
