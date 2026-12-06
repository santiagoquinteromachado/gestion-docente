'use client';

import { useEffect, useState } from 'react';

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
      className={`inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
        hayPendientes
          ? 'bg-[#FEF3C7] text-[#92400E]'
          : 'bg-[#DCFCE7] text-[#166534]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
          hayPendientes ? 'bg-[#F59E0B]' : 'bg-[#22C55E]'
        }`}
      />
      <span>
        {hayPendientes
          ? `Guardado en celular · ${count} pendientes`
          : 'Sincronizado'}
      </span>
    </div>
  );
}
