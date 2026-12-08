import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/supabase/types';
import {
  createOfflineQueue,
  offlineQueue,
} from '@/shared/supabase/offlineQueue';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
    clear(): void {
      store.clear();
    },
    get size(): number {
      return store.size;
    },
  };
}

function stubBrowserEnv(onLine = true) {
  const storage = createMemoryStorage();
  vi.stubGlobal('window', { localStorage: storage });
  vi.stubGlobal('navigator', { onLine });
  return { storage };
}

describe('offlineQueue', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('protección SSR (typeof window === "undefined")', () => {
    it('no lanza errores y retorna valores seguros cuando window es undefined', async () => {
      expect(typeof window).toBe('undefined');

      const queue = createOfflineQueue({ storageKey: 'test_ssr_queue' });
      const statusListener = vi.fn();
      const unsubscribe = queue.onStatusChange(statusListener);

      await expect(
        queue.enqueue({
          table: 'asistencias',
          op: 'upsert',
          payload: { id: '1', estado: 'presente' },
        }),
      ).resolves.toBeUndefined();

      await expect(queue.getPendingCount()).resolves.toBe(0);
      await expect(queue.flush()).resolves.toEqual({ ok: 0, failed: 0 });
      await expect(queue.clear()).resolves.toBeUndefined();

      expect(statusListener).toHaveBeenCalledWith(0);
      unsubscribe();

      await expect(offlineQueue.getPendingCount()).resolves.toBe(0);
      await expect(offlineQueue.flush()).resolves.toEqual({ ok: 0, failed: 0 });
    });
  });

  describe('entorno navegador simulado', () => {
    it('encola operaciones, persiste en localStorage y reporta getPendingCount', async () => {
      const { storage } = stubBrowserEnv(true);
      const storageKey = 'test_enqueue_queue';
      const queue = createOfflineQueue({ storageKey });

      expect(await queue.getPendingCount()).toBe(0);

      await queue.enqueue({
        table: 'asistencias',
        op: 'upsert',
        payload: { estudiante_id: 'est-1', estado: 'ausente' },
        onConflict: 'carga_id,estudiante_id,fecha',
      });
      await queue.enqueue({
        table: 'observaciones',
        op: 'insert',
        payload: { estudiante_id: 'est-1', descripcion: 'Sin uniforme' },
      });

      expect(await queue.getPendingCount()).toBe(2);
      expect(storage.getItem(storageKey)).toBeTruthy();

      const reloadedQueue = createOfflineQueue({ storageKey });
      expect(await reloadedQueue.getPendingCount()).toBe(2);
    });

    it('notifica cambios en onStatusChange al encolar, vaciar y limpiar, y respeta la desuscripción', async () => {
      stubBrowserEnv(true);
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: 'docente-s1' } },
        error: null,
      });
      const upsertMock = vi.fn().mockResolvedValue({ error: null });
      const fromMock = vi.fn().mockReturnValue({ upsert: upsertMock });
      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_listeners_queue',
        getClient: () => client,
      });

      const listener = vi.fn();
      const unsubscribe = queue.onStatusChange(listener);

      await queue.enqueue({
        table: 'asistencias',
        op: 'upsert',
        payload: { estudiante_id: 'est-1', estado: 'presente' },
      });
      expect(listener).toHaveBeenLastCalledWith(1);

      await queue.flush();
      expect(listener).toHaveBeenLastCalledWith(0);

      await queue.enqueue({
        table: 'observaciones',
        op: 'insert',
        payload: { descripcion: 'Participación destacada' },
      });
      expect(listener).toHaveBeenLastCalledWith(1);

      await queue.clear();
      expect(listener).toHaveBeenLastCalledWith(0);

      unsubscribe();
      await queue.enqueue({
        table: 'planeaciones',
        op: 'insert',
        payload: { tema: 'Fracciones' },
      });

      expect(listener).toHaveBeenCalledTimes(4);
    });

    it('clear() limpia la cola y remueve la clave de localStorage (logout)', async () => {
      const { storage } = stubBrowserEnv(true);
      const storageKey = 'test_clear_queue';
      const queue = createOfflineQueue({ storageKey });

      await queue.enqueue({
        table: 'asistencias',
        op: 'upsert',
        payload: { estudiante_id: 'est-1', estado: 'tarde' },
      });
      expect(await queue.getPendingCount()).toBe(1);
      expect(storage.getItem(storageKey)).not.toBeNull();

      await queue.clear();

      expect(await queue.getPendingCount()).toBe(0);
      expect(storage.getItem(storageKey)).toBeNull();
    });

    it('flush() con navigator.onLine === false no llama a Supabase y conserva pendientes', async () => {
      stubBrowserEnv(false);
      const getClient = vi.fn();
      const queue = createOfflineQueue({
        storageKey: 'test_offline_queue',
        getClient,
      });

      await queue.enqueue({
        table: 'asistencias',
        op: 'upsert',
        payload: { estudiante_id: 'est-1', estado: 'ausente' },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 0, failed: 0 });
      expect(getClient).not.toHaveBeenCalled();
      expect(await queue.getPendingCount()).toBe(1);
    });

    it('flush() con navigator.onLine === true ejecuta upsert, insert y update con éxito total', async () => {
      const { storage } = stubBrowserEnv(true);
      const storageKey = 'test_flush_ok_queue';

      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: 'docente-s1' } },
        error: null,
      });
      const upsertMock = vi.fn().mockResolvedValue({ error: null });
      const insertMock = vi.fn().mockResolvedValue({ error: null });
      const eqDocenteMock = vi.fn().mockResolvedValue({ error: null });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqDocenteMock });
      const updateMock = vi.fn().mockReturnValue({ eq: eqIdMock });

      const fromMock = vi.fn((table: string) => {
        if (table === 'asistencias') return { upsert: upsertMock };
        if (table === 'observaciones') return { insert: insertMock };
        return { update: updateMock };
      });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;
      const queue = createOfflineQueue({
        storageKey,
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'asistencias',
        op: 'upsert',
        payload: { estudiante_id: 'est-1', estado: 'ausente' },
        onConflict: 'carga_id,estudiante_id,fecha',
      });
      await queue.enqueue({
        table: 'observaciones',
        op: 'insert',
        payload: { estudiante_id: 'est-1', descripcion: 'No trajo cuaderno' },
      });
      await queue.enqueue({
        table: 'planeaciones',
        op: 'update',
        payload: { id: 'plan-1', completada: true },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 3, failed: 0 });
      expect(await queue.getPendingCount()).toBe(0);
      expect(storage.getItem(storageKey)).toBeNull();

      expect(fromMock).toHaveBeenCalledWith('asistencias');
      expect(upsertMock).toHaveBeenCalledWith(
        { docente_id: 'docente-s1', estudiante_id: 'est-1', estado: 'ausente' },
        { onConflict: 'carga_id,estudiante_id,fecha' },
      );

      expect(fromMock).toHaveBeenCalledWith('observaciones');
      expect(insertMock).toHaveBeenCalledWith({
        docente_id: 'docente-s1',
        estudiante_id: 'est-1',
        descripcion: 'No trajo cuaderno',
      });

      expect(fromMock).toHaveBeenCalledWith('planeaciones');
      expect(updateMock).toHaveBeenCalledWith({ completada: true });
      expect(eqIdMock).toHaveBeenCalledWith('id', 'plan-1');
      expect(eqDocenteMock).toHaveBeenCalledWith('docente_id', 'docente-s1');
    });

    it('flush() conserva únicamente las operaciones fallidas ante un fallo parcial', async () => {
      stubBrowserEnv(true);
      const storageKey = 'test_flush_partial_queue';

      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: 'docente-s1' } },
        error: null,
      });
      const upsertMock = vi.fn().mockResolvedValue({ error: null });
      const insertMock = vi
        .fn()
        .mockResolvedValue({ error: { message: 'Error de red temporal' } });

      const fromMock = vi.fn((table: string) => {
        if (table === 'asistencias') return { upsert: upsertMock };
        return { insert: insertMock };
      });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;
      const queue = createOfflineQueue({
        storageKey,
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'asistencias',
        op: 'upsert',
        payload: { estudiante_id: 'est-1', estado: 'ausente' },
      });
      await queue.enqueue({
        table: 'observaciones',
        op: 'insert',
        payload: { estudiante_id: 'est-2', descripcion: 'Pendiente de sync' },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 1, failed: 1 });
      expect(upsertMock).toHaveBeenCalledWith(
        { docente_id: 'docente-s1', estudiante_id: 'est-1', estado: 'ausente' },
        undefined,
      );
      expect(insertMock).toHaveBeenCalledWith({
        docente_id: 'docente-s1',
        estudiante_id: 'est-2',
        descripcion: 'Pendiente de sync',
      });
      expect(await queue.getPendingCount()).toBe(1);

      insertMock.mockResolvedValueOnce({ error: null });
      const retryResult = await queue.flush();
      expect(retryResult).toEqual({ ok: 1, failed: 0 });
      expect(await queue.getPendingCount()).toBe(0);
    });

    it('flush() es idempotente ante dos llamadas simultáneas sin duplicar mutaciones', async () => {
      stubBrowserEnv(true);

      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: 'docente-s1' } },
        error: null,
      });
      let resolveMutation!: (value: { error: null }) => void;
      const pendingPromise = new Promise<{ error: null }>((resolve) => {
        resolveMutation = resolve;
      });
      const upsertMock = vi.fn().mockReturnValue(pendingPromise);
      const fromMock = vi.fn().mockReturnValue({ upsert: upsertMock });
      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_idempotent_queue',
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'asistencias',
        op: 'upsert',
        payload: { estudiante_id: 'est-1', estado: 'tarde' },
      });

      const firstFlush = queue.flush();
      const secondFlush = queue.flush();

      resolveMutation({ error: null });

      const [firstResult, secondResult] = await Promise.all([
        firstFlush,
        secondFlush,
      ]);

      expect(firstResult).toEqual({ ok: 1, failed: 0 });
      expect(secondResult).toEqual({ ok: 0, failed: 0 });
      expect(upsertMock).toHaveBeenCalledTimes(1);
      expect(await queue.getPendingCount()).toBe(0);
    });
  });
});
