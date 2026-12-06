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
  vi.stubGlobal('window', { localStorage: storage });
  vi.stubGlobal('navigator', { onLine });
  return { storage };
}

describe('offlineQueue — Sprint S3 (fail-closed auth, update seguro y planeaciones)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('modo fail-closed de autenticación en flush()', () => {
    it('no ejecuta .from() y conserva los ítems cuando falta supabase.auth.getUser', async () => {
      stubBrowserEnv(true);
      const fromMock = vi.fn();
      const clientSinAuth = {
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_s3_missing_auth',
        getClient: () => clientSinAuth,
      });

      await queue.enqueue({
        table: 'planeaciones',
        op: 'update',
        payload: { id: 'plan-1', ejecutada: true },
      });
      await queue.enqueue({
        table: 'asistencias',
        op: 'upsert',
        payload: { estudiante_id: 'est-1', estado: 'AUSENTE' },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 0, failed: 2 });
      expect(fromMock).not.toHaveBeenCalled();
      expect(await queue.getPendingCount()).toBe(2);
    });

    it('no ejecuta .from() y conserva los ítems cuando auth.getUser() retorna error', async () => {
      stubBrowserEnv(true);
      const fromMock = vi.fn();
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: null },
        error: { message: 'Token revocado' },
      });
      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_s3_getuser_error',
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'planeaciones',
        op: 'update',
        payload: { id: 'plan-2', ejecutada: false },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 0, failed: 1 });
      expect(fromMock).not.toHaveBeenCalled();
      expect(await queue.getPendingCount()).toBe(1);
    });

    it('no ejecuta .from() y conserva los ítems cuando user es null o no tiene id válido', async () => {
      stubBrowserEnv(true);
      const fromMock = vi.fn();
      const getUserMock = vi
        .fn()
        .mockResolvedValueOnce({
          data: { user: null },
          error: null,
        })
        .mockResolvedValueOnce({
          data: { user: { id: '   ' } },
          error: null,
        });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_s3_null_or_blank_user',
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'observaciones',
        op: 'insert',
        payload: { estudiante_id: 'est-1', nota_rapida: 'Sin sesión válida' },
      });

      const resNull = await queue.flush();
      expect(resNull).toEqual({ ok: 0, failed: 1 });
      expect(fromMock).not.toHaveBeenCalled();
      expect(await queue.getPendingCount()).toBe(1);

      const resBlank = await queue.flush();
      expect(resBlank).toEqual({ ok: 0, failed: 1 });
      expect(fromMock).not.toHaveBeenCalled();
      expect(await queue.getPendingCount()).toBe(1);
    });

    it('no ejecuta .from() cuando auth.getUser() lanza una excepción', async () => {
      stubBrowserEnv(true);
      const fromMock = vi.fn();
      const getUserMock = vi.fn().mockRejectedValue(new Error('Fallo de red en auth'));
      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_s3_getuser_throws',
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'planeaciones',
        op: 'update',
        payload: { id: 'plan-3', ejecutada: true },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 0, failed: 1 });
      expect(fromMock).not.toHaveBeenCalled();
      expect(await queue.getPendingCount()).toBe(1);
    });
  });

  describe('modo fail-closed en operación update', () => {
    it('falla de forma segura si el builder devuelto por .update().eq("id", ...) no tiene método .eq', async () => {
      stubBrowserEnv(true);
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: 'docente-s3' } },
        error: null,
      });
      const eqIdSinSegundoEq = vi.fn().mockReturnValue({ error: null });
      const updateMock = vi.fn().mockReturnValue({ eq: eqIdSinSegundoEq });
      const fromMock = vi.fn().mockReturnValue({ update: updateMock });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_s3_update_no_second_eq',
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'planeaciones',
        op: 'update',
        payload: { id: 'plan-10', ejecutada: true },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 0, failed: 1 });
      expect(eqIdSinSegundoEq).toHaveBeenCalledWith('id', 'plan-10');
      expect(await queue.getPendingCount()).toBe(1);
    });

    it('falla de forma segura si el segundo .eq("docente_id", user.id) retorna error', async () => {
      stubBrowserEnv(true);
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: 'docente-s3' } },
        error: null,
      });
      const eqDocenteMock = vi.fn().mockResolvedValue({
        error: { message: 'new row violates row-level security policy' },
      });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqDocenteMock });
      const updateMock = vi.fn().mockReturnValue({ eq: eqIdMock });
      const fromMock = vi.fn().mockReturnValue({ update: updateMock });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_s3_update_docente_eq_error',
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'planeaciones',
        op: 'update',
        payload: { id: 'plan-11', ejecutada: true },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 0, failed: 1 });
      expect(eqIdMock).toHaveBeenCalledWith('id', 'plan-11');
      expect(eqDocenteMock).toHaveBeenCalledWith('docente_id', 'docente-s3');
      expect(await queue.getPendingCount()).toBe(1);
    });

    it('falla de forma segura cuando el payload de update carece de un id válido', async () => {
      stubBrowserEnv(true);
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: 'docente-s3' } },
        error: null,
      });
      const updateMock = vi.fn();
      const fromMock = vi.fn().mockReturnValue({ update: updateMock });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey: 'test_s3_update_missing_id',
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'planeaciones',
        op: 'update',
        payload: { id: '', ejecutada: true },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 0, failed: 1 });
      expect(updateMock).not.toHaveBeenCalled();
      expect(await queue.getPendingCount()).toBe(1);
    });
  });

  describe('sincronización de estado ejecutada en planeaciones', () => {
    it('usa docente_id de sesión e impide sobreescribir id o docente_id en el body de update', async () => {
      const { storage } = stubBrowserEnv(true);
      const storageKey = 'test_s3_planeaciones_sync';

      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: 'docente-s3' } },
        error: null,
      });
      const eqDocenteMock = vi.fn().mockResolvedValue({ error: null });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqDocenteMock });
      const updateMock = vi.fn().mockReturnValue({ eq: eqIdMock });
      const fromMock = vi.fn().mockReturnValue({ update: updateMock });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const queue = createOfflineQueue({
        storageKey,
        getClient: () => client,
      });

      await queue.enqueue({
        table: 'planeaciones',
        op: 'update',
        payload: {
          id: 'plan-s3-1',
          docente_id: 'docente-atacante',
          ejecutada: true,
        },
      });

      const result = await queue.flush();

      expect(result).toEqual({ ok: 1, failed: 0 });
      expect(fromMock).toHaveBeenCalledWith('planeaciones');
      expect(updateMock).toHaveBeenCalledWith({ ejecutada: true });
      const sentUpdateBody = updateMock.mock.calls[0]?.[0] as Record<
        string,
        unknown
      >;
      expect(sentUpdateBody).not.toHaveProperty('id');
      expect(sentUpdateBody).not.toHaveProperty('docente_id');
      expect(eqIdMock).toHaveBeenCalledWith('id', 'plan-s3-1');
      expect(eqDocenteMock).toHaveBeenCalledWith('docente_id', 'docente-s3');
      expect(await queue.getPendingCount()).toBe(0);
      expect(storage.getItem(storageKey)).toBeNull();
    });
  });
});
