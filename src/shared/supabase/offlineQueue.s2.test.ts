import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/supabase/types';
import { createOfflineQueue } from '@/shared/supabase/offlineQueue';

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
  };
}

function stubBrowserEnv(onLine = true) {
  const storage = createMemoryStorage();
  const navigatorMock = { onLine };
  vi.stubGlobal('window', { localStorage: storage });
  vi.stubGlobal('navigator', navigatorMock);
  return { storage, navigatorMock };
}

describe('offlineQueue — Sprint S2 (auth, docente_id, soft delete e idempotencia)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('flush() con navigator.onLine = false no llama a Supabase, conserva pendientes y al volver online ejecuta una sola vez incluso ante llamadas concurrentes', async () => {
    const { navigatorMock } = stubBrowserEnv(false);

    let resolveUpsert!: (value: { error: null }) => void;
    const upsertPromise = new Promise<{ error: null }>((resolve) => {
      resolveUpsert = resolve;
    });

    const getUserMock = vi.fn().mockResolvedValue({
      data: { user: { id: 'docente-s2' } },
      error: null,
    });
    const upsertMock = vi.fn().mockReturnValue(upsertPromise);
    const fromMock = vi.fn().mockReturnValue({ upsert: upsertMock });
    const getClient = vi.fn(
      () =>
        ({
          auth: { getUser: getUserMock },
          from: fromMock,
        }) as unknown as SupabaseClient<Database>,
    );

    const queue = createOfflineQueue({
      storageKey: 'test_s2_offline_to_online',
      getClient,
    });

    await queue.enqueue({
      table: 'asistencias',
      op: 'upsert',
      onConflict: 'asignacion_id,estudiante_id,fecha',
      payload: {
        asignacion_id: 'asig-1',
        estudiante_id: 'est-1',
        fecha: '2026-12-06',
        estado: 'AUSENTE',
      },
    });

    // Sin conexión: no toca Supabase y mantiene la cola intacta
    const offlineResult = await queue.flush();
    expect(offlineResult).toEqual({ ok: 0, failed: 0 });
    expect(getClient).not.toHaveBeenCalled();
    expect(await queue.getPendingCount()).toBe(1);

    // Reconexión con llamadas concurrentes: solo se ejecuta una vez
    navigatorMock.onLine = true;
    const flushA = queue.flush();
    const flushB = queue.flush();

    // Espera microtask para que auth.getUser() resuelva e inicie el upsert
    await vi.waitFor(() => {
      expect(upsertMock).toHaveBeenCalledTimes(1);
    });

    resolveUpsert({ error: null });
    const [resA, resB] = await Promise.all([flushA, flushB]);

    expect(resA).toEqual({ ok: 1, failed: 0 });
    expect(resB).toEqual({ ok: 0, failed: 0 });
    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(await queue.getPendingCount()).toBe(0);
  });

  it('inyecta docente_id desde auth.getUser() en upsert/insert y limpia docente_id del body en update encadenando .eq(id).eq(docente_id)', async () => {
    const { storage } = stubBrowserEnv(true);
    const storageKey = 'test_s2_docente_injection';

    const getUserMock = vi.fn().mockResolvedValue({
      data: { user: { id: 'docente-s2' } },
      error: null,
    });
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    const insertMock = vi.fn().mockResolvedValue({ error: null });
    const eqDocenteMock = vi.fn().mockResolvedValue({ error: null });
    const eqIdMock = vi.fn().mockReturnValue({ eq: eqDocenteMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqIdMock });

    const fromMock = vi.fn((table: string) => {
      if (table === 'asistencias') {
        return { upsert: upsertMock };
      }
      if (table === 'observaciones') {
        return { insert: insertMock, update: updateMock };
      }
      throw new Error(`Tabla inesperada: ${table}`);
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
      onConflict: 'asignacion_id,estudiante_id,fecha',
      payload: {
        docente_id: 'docente-suplantado',
        asignacion_id: 'asig-1',
        estudiante_id: 'est-1',
        fecha: '2026-12-06',
        estado: 'TARDANZA',
      },
    });

    await queue.enqueue({
      table: 'observaciones',
      op: 'insert',
      payload: {
        id: 'obs-1',
        asignacion_id: 'asig-1',
        estudiante_id: 'est-1',
        fecha: '2026-12-06',
        categoria: 'TAREA',
        nota_rapida: 'No entregó actividad de clase.',
      },
    });

    await queue.enqueue({
      table: 'observaciones',
      op: 'update',
      payload: {
        id: 'obs-1',
        docente_id: 'docente-ajeno',
        anulada: true,
        motivo_anulacion: 'Registro duplicado',
      },
    });

    const result = await queue.flush();

    expect(result).toEqual({ ok: 3, failed: 0 });
    expect(await queue.getPendingCount()).toBe(0);
    expect(storage.getItem(storageKey)).toBeNull();

    expect(upsertMock).toHaveBeenCalledWith(
      {
        docente_id: 'docente-s2',
        asignacion_id: 'asig-1',
        estudiante_id: 'est-1',
        fecha: '2026-12-06',
        estado: 'TARDANZA',
      },
      { onConflict: 'asignacion_id,estudiante_id,fecha' },
    );

    expect(insertMock).toHaveBeenCalledWith({
      docente_id: 'docente-s2',
      id: 'obs-1',
      asignacion_id: 'asig-1',
      estudiante_id: 'est-1',
      fecha: '2026-12-06',
      categoria: 'TAREA',
      nota_rapida: 'No entregó actividad de clase.',
    });

    expect(updateMock).toHaveBeenCalledWith({
      anulada: true,
      motivo_anulacion: 'Registro duplicado',
    });
    expect(eqIdMock).toHaveBeenCalledWith('id', 'obs-1');
    expect(eqDocenteMock).toHaveBeenCalledWith('docente_id', 'docente-s2');
  });

  it('aborta flush() sin mutar la BD y conserva pendientes cuando auth.getUser() retorna user: null', async () => {
    stubBrowserEnv(true);
    const fromMock = vi.fn();
    const getUserMock = vi.fn().mockResolvedValue({
      data: { user: null },
      error: null,
    });
    const client = {
      auth: { getUser: getUserMock },
      from: fromMock,
    } as unknown as SupabaseClient<Database>;

    const queue = createOfflineQueue({
      storageKey: 'test_s2_no_user',
      getClient: () => client,
    });

    await queue.enqueue({
      table: 'asistencias',
      op: 'upsert',
      payload: { estudiante_id: 'est-1', estado: 'AUSENTE' },
    });
    await queue.enqueue({
      table: 'observaciones',
      op: 'insert',
      payload: { id: 'obs-2', nota_rapida: 'Pendiente sin sesión' },
    });

    const result = await queue.flush();

    expect(result).toEqual({ ok: 0, failed: 2 });
    expect(fromMock).not.toHaveBeenCalled();
    expect(await queue.getPendingCount()).toBe(2);
  });

  it('aborta flush() sin mutar la BD y conserva pendientes cuando auth.getUser() retorna error', async () => {
    stubBrowserEnv(true);
    const fromMock = vi.fn();
    const getUserMock = vi.fn().mockResolvedValue({
      data: { user: null },
      error: { message: 'JWT expired' },
    });
    const client = {
      auth: { getUser: getUserMock },
      from: fromMock,
    } as unknown as SupabaseClient<Database>;

    const queue = createOfflineQueue({
      storageKey: 'test_s2_auth_error',
      getClient: () => client,
    });

    await queue.enqueue({
      table: 'observaciones',
      op: 'update',
      payload: { id: 'obs-3', anulada: true, motivo_anulacion: 'Error' },
    });

    const result = await queue.flush();

    expect(result).toEqual({ ok: 0, failed: 1 });
    expect(fromMock).not.toHaveBeenCalled();
    expect(await queue.getPendingCount()).toBe(1);
  });
});
