'use client';

import { useEffect, useState } from 'react';
import { AulaIcon } from './AulaIcons';

export type SyncStatusBadgeProps = {
  pendingCount?: number;
  onOnlineFlush?: () => void;
};

export function SyncStatusBadge({
  pendingCount,
  onOnlineFlush,
}: SyncStatusBadgeProps) {
  const [eventCount, setEventCount] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleCountEvent = (event: Event) => {
      const customEvent = event as CustomEvent<{ count?: number }>;
      const nextCount = customEvent.detail?.count;
      if (typeof nextCount === 'number' && Number.isFinite(nextCount)) {
        setEventCount(Math.max(0, nextCount));
      }
    };

    const handleOnline = () => {
      onOnlineFlush?.();
      window.dispatchEvent(new CustomEvent('gd:offline-queue-flush'));
    };

    window.addEventListener('gd:offline-queue-count', handleCountEvent);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('gd:offline-queue-count', handleCountEvent);
      window.removeEventListener('online', handleOnline);
    };
  }, [onOnlineFlush]);

  const count = pendingCount ?? eventCount ?? 0;
  const hayPendientes = count > 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex min-h-[36px] items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change ${
        hayPendientes
          ? 'bg-pending-amber-bg text-on-pending-amber-bg'
          : 'bg-sync-green-bg text-on-sync-green-bg'
      }`}
    >
      <AulaIcon
        name={hayPendientes ? 'cloud_upload' : 'cloud_done'}
        className="w-4 h-4 shrink-0"
      />
      <span className="whitespace-nowrap tabular-nums">
        {hayPendientes
          ? `Guardado en celular · ${count} ${count === 1 ? 'pendiente' : 'pendientes'}`
          : 'Sincronizado'}
      </span>
    </div>
  );
}
