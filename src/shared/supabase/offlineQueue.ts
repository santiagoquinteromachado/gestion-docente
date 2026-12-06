import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from './client';
import type { Database, TablesInsert, TablesUpdate } from './types';

export type QueueTable = 'asistencias' | 'observaciones' | 'planeaciones';

export type QueueOp = {
  id: string;
  table: QueueTable;
  op: 'upsert' | 'insert' | 'update';
  payload: Record<string, unknown>;
  onConflict?: string;
  createdAt: number;
};

export interface OfflineQueue {
  enqueue(op: Omit<QueueOp, 'id' | 'createdAt'>): Promise<void>;
  flush(): Promise<{ ok: number; failed: number }>;
  getPendingCount(): Promise<number>;
  onStatusChange(cb: (count: number) => void): () => void;
  clear(): Promise<void>;
}

export interface OfflineQueueOptions {
  storageKey?: string;
  getClient?: () => SupabaseClient<Database>;
}

const DEFAULT_STORAGE_KEY = 'gd_offline_queue_v1';
const VALID_TABLES: ReadonlySet<string> = new Set([
  'asistencias',
  'observaciones',
  'planeaciones',
]);
const VALID_OPS: ReadonlySet<string> = new Set(['upsert', 'insert', 'update']);

type MutationResponse = PromiseLike<{ error: { message: string } | null }>;

interface UpdateFilterBuilder extends MutationResponse {
  eq?: (column: 'docente_id', value: string) => MutationResponse;
}

interface TableMutator<TTable extends QueueTable> {
  upsert(
    values: TablesInsert<TTable>,
    options?: { onConflict?: string },
  ): MutationResponse;
  insert(values: TablesInsert<TTable>): MutationResponse;
  update(values: TablesUpdate<TTable>): {
    eq(column: 'id', value: string): UpdateFilterBuilder;
  };
}

type AuthWithGetUser = {
  getUser?: () => Promise<{
    data: { user: { id: string } | null };
    error: { message: string } | null;
  }>;
};

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidQueueOp(value: unknown): value is QueueOp {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.table === 'string' &&
    VALID_TABLES.has(value.table) &&
    typeof value.op === 'string' &&
    VALID_OPS.has(value.op) &&
    isRecord(value.payload) &&
    (value.onConflict === undefined || typeof value.onConflict === 'string') &&
    typeof value.createdAt === 'number'
  );
}

function generateOpId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `op_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function runTableMutation<TTable extends QueueTable>(
  tableClient: TableMutator<TTable>,
  item: QueueOp,
  docenteId: string | null,
): Promise<boolean> {
  if (item.op === 'upsert') {
    const payload =
      docenteId !== null
        ? { ...item.payload, docente_id: docenteId }
        : item.payload;
    const { error } = await tableClient.upsert(
      payload as TablesInsert<TTable>,
      item.onConflict ? { onConflict: item.onConflict } : undefined,
    );
    return error === null;
  }

  if (item.op === 'insert') {
    const payload =
      docenteId !== null
        ? { ...item.payload, docente_id: docenteId }
        : item.payload;
    const { error } = await tableClient.insert(
      payload as TablesInsert<TTable>,
    );
    return error === null;
  }

  const { id, ...rawFields } = item.payload;
  if (typeof id !== 'string' || id.trim().length === 0) {
    return false;
  }

  if (docenteId !== null) {
    const cleanFields: Record<string, unknown> = { ...rawFields };
    delete cleanFields.docente_id;
    if (item.table === 'asistencias' && cleanFields.updated_at === undefined) {
      cleanFields.updated_at = new Date().toISOString();
    }

    const afterIdFilter = tableClient
      .update(cleanFields as TablesUpdate<TTable>)
      .eq('id', id);
    const response =
      typeof afterIdFilter.eq === 'function'
        ? await afterIdFilter.eq('docente_id', docenteId)
        : await afterIdFilter;
    return response.error === null;
  }

  const { error } = await tableClient
    .update(rawFields as TablesUpdate<TTable>)
    .eq('id', id);
  return error === null;
}

async function executeQueueOp(
  supabase: SupabaseClient<Database>,
  item: QueueOp,
  docenteId: string | null,
): Promise<boolean> {
  try {
    switch (item.table) {
      case 'asistencias':
        return await runTableMutation<'asistencias'>(
          supabase.from('asistencias'),
          item,
          docenteId,
        );
      case 'observaciones':
        return await runTableMutation<'observaciones'>(
          supabase.from('observaciones'),
          item,
          docenteId,
        );
      case 'planeaciones':
        return await runTableMutation<'planeaciones'>(
          supabase.from('planeaciones'),
          item,
          docenteId,
        );
    }
  } catch {
    return false;
  }
}

/**
 * Crea una instancia de cola offline persistente en `localStorage` con protección SSR.
 */
export function createOfflineQueue(
  options: OfflineQueueOptions = {},
): OfflineQueue {
  const storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
  const resolveClient = options.getClient ?? createClient;
  const listeners = new Set<(count: number) => void>();
  let isFlushing = false;

  const readQueue = (): QueueOp[] => {
    if (!isBrowser()) return [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isValidQueueOp);
    } catch {
      return [];
    }
  };

  const writeQueue = (items: QueueOp[]): void => {
    if (!isBrowser()) return;
    try {
      if (items.length === 0) {
        window.localStorage.removeItem(storageKey);
      } else {
        window.localStorage.setItem(storageKey, JSON.stringify(items));
      }
    } catch {
      // Ignora errores de cuota o acceso restringido a localStorage en modo privado
    }
  };

  const notify = (count: number): void => {
    listeners.forEach((cb) => {
      try {
        cb(count);
      } catch {
        // Un listener defectuoso no debe romper la notificación de los demás
      }
    });
  };

  return {
    async enqueue(op) {
      if (!isBrowser()) return;
      const items = readQueue();
      const nextOp: QueueOp = {
        ...op,
        id: generateOpId(),
        createdAt: Date.now(),
      };
      items.push(nextOp);
      writeQueue(items);
      notify(items.length);
    },

    async flush() {
      if (!isBrowser()) return { ok: 0, failed: 0 };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: 0, failed: 0 };
      }
      if (isFlushing) return { ok: 0, failed: 0 };

      const snapshot = readQueue();
      if (snapshot.length === 0) {
        return { ok: 0, failed: 0 };
      }

      isFlushing = true;
      let ok = 0;
      let failed = 0;
      const succeededIds = new Set<string>();

      try {
        const supabase = resolveClient();
        let docenteId: string | null = null;
        const maybeAuth = (supabase as { auth?: AuthWithGetUser }).auth;

        if (maybeAuth && typeof maybeAuth.getUser === 'function') {
          try {
            const {
              data: { user },
              error,
            } = await maybeAuth.getUser();

            if (error || !user) {
              return { ok: 0, failed: snapshot.length };
            }

            docenteId = user.id;
          } catch {
            return { ok: 0, failed: snapshot.length };
          }
        }

        for (const item of snapshot) {
          const success = await executeQueueOp(supabase, item, docenteId);
          if (success) {
            ok += 1;
            succeededIds.add(item.id);
          } else {
            failed += 1;
          }
        }

        // Conserva operaciones fallidas y cualquiera encolada durante la sincronización
        const current = readQueue();
        const remaining = current.filter((item) => !succeededIds.has(item.id));
        writeQueue(remaining);
        notify(remaining.length);

        return { ok, failed };
      } finally {
        isFlushing = false;
      }
    },

    async getPendingCount() {
      if (!isBrowser()) return 0;
      return readQueue().length;
    },

    onStatusChange(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },

    async clear() {
      if (isBrowser()) {
        writeQueue([]);
      }
      notify(0);
    },
  };
}

export const offlineQueue: OfflineQueue = createOfflineQueue();
