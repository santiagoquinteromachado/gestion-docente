import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DomainError, isDomainError } from '@/shared/errors/DomainError';
import type { OfflineQueue } from '@/shared/supabase/offlineQueue';
import type { Database, Tables } from '@/shared/supabase/types';
import {
  ActualizarPlaneacionSchema,
  CambiarEjecucionPlaneacionSchema,
  CrearPlaneacionSchema,
  EliminarPlaneacionSchema,
  RecursoPlaneacionSchema,
  normalizarRecursosUrls,
} from '@/features/planeacion/schemas/planeacion.schema';
import type { PlaneacionConCarga } from '@/features/planeacion/repositories/planeacion.repository';
import {
  createPlaneacionService,
  encolarEjecucionPlaneacionOffline,
  filtrarPlaneaciones,
} from '@/features/planeacion/services/planeacion.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ASIGNACION_A = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ASIGNACION_B = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const GRUPO_ID = '22222222-2222-4222-8222-222222222222';
const PLAN_ID = '77777777-7777-4777-8777-777777777777';

function crearCargaRow(
  overrides: Partial<Tables<'carga_academica'>> = {},
): Tables<'carga_academica'> {
  return {
    id: ASIGNACION_A,
    docente_id: DOCENTE_ID,
    grupo_id: GRUPO_ID,
    materia: 'Matemáticas',
    color_hex: '#16a34a',
    activa: true,
    created_at: '2026-02-01T10:00:00.000Z',
    ...overrides,
  };
}

function crearPlaneacionRow(
  overrides: Partial<Tables<'planeaciones'>> = {},
): Tables<'planeaciones'> {
  return {
    id: PLAN_ID,
    docente_id: DOCENTE_ID,
    asignacion_id: ASIGNACION_A,
    fecha_clase: '2026-12-06',
    tema: 'Fracciones equivalentes en primaria',
    objetivo_pedagogico: 'Representar fracciones con material concreto.',
    justificacion_ia: null,
    recursos_urls: [
      { titulo: 'Guía PDF', url: 'https://ejemplo.edu.co/guia.pdf' },
    ],
    ejecutada: false,
    created_at: '2026-12-05T12:00:00.000Z',
    ...overrides,
  };
}

function crearPlaneacionConCarga(
  overrides: Partial<PlaneacionConCarga> = {},
): PlaneacionConCarga {
  return {
    ...crearPlaneacionRow(),
    carga: {
      id: ASIGNACION_A,
      materia: 'Matemáticas',
      color_hex: '#16a34a',
      activa: true,
      grupo: {
        id: GRUPO_ID,
        nombre: '4°A',
        anio_lectivo: 2026,
      },
    },
    ...overrides,
  };
}

describe('planeacion — esquemas, filtros, offline y servicio (S3)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('esquemas Zod y normalizarRecursosUrls', () => {
    it('RecursoPlaneacionSchema valida URLs http/https, limpia espacios y rechaza protocolos inseguros', () => {
      const ok = RecursoPlaneacionSchema.safeParse({
        titulo: '  Video explicativo  ',
        url: 'https://aulaclara.edu.co/video',
      });
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data).toEqual({
          titulo: 'Video explicativo',
          url: 'https://aulaclara.edu.co/video',
        });
      }

      expect(
        RecursoPlaneacionSchema.safeParse({
          titulo: '   ',
          url: 'https://aulaclara.edu.co/guia',
        }).success,
      ).toBe(false);

      expect(
        RecursoPlaneacionSchema.safeParse({
          titulo: 'Script',
          url: 'javascript:alert(1)',
        }).success,
      ).toBe(false);

      expect(
        RecursoPlaneacionSchema.safeParse({
          titulo: 'Sin protocolo',
          url: 'aulaclara.edu.co/guia',
        }).success,
      ).toBe(false);
    });

    it('CrearPlaneacionSchema valida fecha YYYY-MM-DD, aplica trim y defaults', () => {
      const parsed = CrearPlaneacionSchema.safeParse({
        asignacion_id: ASIGNACION_A,
        fecha_clase: ' 2026-12-06 ',
        tema: '  Multiplicación por dos cifras  ',
        objetivo_pedagogico: '   ',
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data).toEqual({
          asignacion_id: ASIGNACION_A,
          fecha_clase: '2026-12-06',
          tema: 'Multiplicación por dos cifras',
          objetivo_pedagogico: '',
          recursos_urls: [],
          ejecutada: false,
        });
      }

      expect(
        CrearPlaneacionSchema.safeParse({
          asignacion_id: ASIGNACION_A,
          fecha_clase: '2026-02-30',
          tema: 'Tema válido',
        }).success,
      ).toBe(false);

      expect(
        CrearPlaneacionSchema.safeParse({
          asignacion_id: 'no-uuid',
          fecha_clase: '2026-12-06',
          tema: 'Tema válido',
        }).success,
      ).toBe(false);

      expect(
        CrearPlaneacionSchema.safeParse({
          asignacion_id: ASIGNACION_A,
          fecha_clase: '2026-12-06',
          tema: '  Ab  ',
        }).success,
      ).toBe(false);
    });

    it('ActualizarPlaneacionSchema, CambiarEjecucionPlaneacionSchema y EliminarPlaneacionSchema validan UUID y tipos', () => {
      expect(
        ActualizarPlaneacionSchema.safeParse({
          id: PLAN_ID,
          asignacion_id: ASIGNACION_A,
          fecha_clase: '2026-12-07',
          tema: 'Repaso de divisiones',
          ejecutada: true,
        }).success,
      ).toBe(true);

      expect(
        ActualizarPlaneacionSchema.safeParse({
          id: 'bad-id',
          asignacion_id: ASIGNACION_A,
          fecha_clase: '2026-12-07',
          tema: 'Repaso de divisiones',
        }).success,
      ).toBe(false);

      expect(
        CambiarEjecucionPlaneacionSchema.safeParse({
          id: PLAN_ID,
          ejecutada: true,
        }).success,
      ).toBe(true);

      expect(
        CambiarEjecucionPlaneacionSchema.safeParse({
          id: PLAN_ID,
          ejecutada: 'si',
        }).success,
      ).toBe(false);

      expect(
        EliminarPlaneacionSchema.safeParse({ id: PLAN_ID }).success,
      ).toBe(true);
      expect(
        EliminarPlaneacionSchema.safeParse({ id: '123' }).success,
      ).toBe(false);
    });

    it('normalizarRecursosUrls filtra entradas inválidas y retorna [] cuando raw no es arreglo', () => {
      expect(normalizarRecursosUrls(null)).toEqual([]);
      expect(normalizarRecursosUrls({ titulo: 'No array' })).toEqual([]);
      expect(
        normalizarRecursosUrls([
          { titulo: '  Ficha 1 ', url: 'https://ejemplo.com/ficha' },
          { titulo: '', url: 'https://ejemplo.com/vacio' },
          { titulo: 'Mal esquema', url: 'ftp://ejemplo.com/archivo' },
          null,
        ]),
      ).toEqual([{ titulo: 'Ficha 1', url: 'https://ejemplo.com/ficha' }]);
    });
  });

  describe('filtrarPlaneaciones', () => {
    const items: PlaneacionConCarga[] = [
      crearPlaneacionConCarga({
        id: 'plan-1',
        asignacion_id: ASIGNACION_A,
        tema: 'Fracciones equivalentes',
        objetivo_pedagogico: 'Comprender mitades y cuartos.',
        ejecutada: false,
      }),
      crearPlaneacionConCarga({
        id: 'plan-2',
        asignacion_id: ASIGNACION_A,
        tema: 'Lectura comprensiva',
        objetivo_pedagogico: 'Identificar idea principal del cuento.',
        ejecutada: true,
        carga: {
          id: ASIGNACION_A,
          materia: 'Lenguaje',
          color_hex: '#2563eb',
          activa: true,
          grupo: { id: GRUPO_ID, nombre: '4°A', anio_lectivo: 2026 },
        },
      }),
      crearPlaneacionConCarga({
        id: 'plan-3',
        asignacion_id: ASIGNACION_B,
        tema: 'Ecosistemas acuáticos',
        objetivo_pedagogico: 'Clasificar fauna del río.',
        ejecutada: true,
        carga: {
          id: ASIGNACION_B,
          materia: 'Ciencias Naturales',
          color_hex: '#059669',
          activa: true,
          grupo: { id: '33333333-3333-4333-8333-333333333333', nombre: '5°B', anio_lectivo: 2026 },
        },
      }),
    ];

    it('filtra por asignacionId, estado y calcula conteos sobre la base filtrada', () => {
      const resultado = filtrarPlaneaciones(items, {
        asignacionId: ASIGNACION_A,
        estado: 'PENDIENTES',
      });

      expect(resultado.planeaciones.map((p) => p.id)).toEqual(['plan-1']);
      expect(resultado.conteos).toEqual({
        total: 2,
        pendientes: 1,
        ejecutadas: 1,
      });

      const ejecutadas = filtrarPlaneaciones(items, {
        estado: 'EJECUTADAS',
      });
      expect(ejecutadas.planeaciones.map((p) => p.id)).toEqual([
        'plan-2',
        'plan-3',
      ]);
      expect(ejecutadas.conteos).toEqual({
        total: 3,
        pendientes: 1,
        ejecutadas: 2,
      });
    });

    it('filtra por búsqueda en tema y objetivo pedagógico sin distinguir tildes ni mayúsculas', () => {
      const porTema = filtrarPlaneaciones(items, {
        busqueda: '  acuaticos  ',
      });
      expect(porTema.planeaciones.map((p) => p.id)).toEqual(['plan-3']);

      const porObjetivo = filtrarPlaneaciones(items, {
        busqueda: 'MITADES Y CUARTOS',
      });
      expect(porObjetivo.planeaciones.map((p) => p.id)).toEqual(['plan-1']);
    });
  });

  describe('encolarEjecucionPlaneacionOffline', () => {
    it('respeta guarda SSR (window undefined) sin encolar y encola en navegador simulado', async () => {
      expect(typeof window).toBe('undefined');
      const enqueueMock = vi.fn().mockResolvedValue(undefined);
      const queueMock = { enqueue: enqueueMock } as unknown as OfflineQueue;

      const ssrOk = await encolarEjecucionPlaneacionOffline(
        { id: PLAN_ID, ejecutada: true },
        queueMock,
      );
      expect(ssrOk).toBe(false);
      expect(enqueueMock).not.toHaveBeenCalled();

      vi.stubGlobal('window', { localStorage: { getItem: vi.fn() } });
      const browserOk = await encolarEjecucionPlaneacionOffline(
        { id: PLAN_ID, ejecutada: false },
        queueMock,
      );
      expect(browserOk).toBe(true);
      expect(enqueueMock).toHaveBeenCalledWith({
        table: 'planeaciones',
        op: 'update',
        payload: {
          id: PLAN_ID,
          ejecutada: false,
        },
      });
    });

    it('lanza DomainError VALIDATION_ERROR si la entrada es inválida', async () => {
      const enqueueMock = vi.fn();
      const queueMock = { enqueue: enqueueMock } as unknown as OfflineQueue;

      await expect(
        encolarEjecucionPlaneacionOffline(
          { id: 'invalido', ejecutada: true },
          queueMock,
        ),
      ).rejects.toSatisfy(
        (err: unknown) =>
          isDomainError(err) && err.code === 'VALIDATION_ERROR',
      );
      expect(enqueueMock).not.toHaveBeenCalled();
    });
  });

  describe('createPlaneacionService', () => {
    it('listarPlaneaciones exige sesión, filtra por docente_id y valida asignacionId opcional', async () => {
      const filas = [crearPlaneacionConCarga()];
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      const orderCreatedMock = vi.fn().mockResolvedValue({
        data: filas,
        error: null,
      });
      const orderFechaMock = vi.fn().mockReturnValue({
        order: orderCreatedMock,
      });
      const eqPendientesMock = vi.fn().mockReturnValue({
        order: orderFechaMock,
      });
      const eqAsignacionMock = vi.fn().mockReturnValue({
        eq: eqPendientesMock,
      });
      const eqDocenteMock = vi.fn().mockReturnValue({
        eq: eqAsignacionMock,
      });
      const selectMock = vi.fn().mockReturnValue({
        eq: eqDocenteMock,
      });

      const client = {
        auth: { getUser: getUserMock },
        from: vi.fn(() => ({ select: selectMock })),
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);
      const res = await service.listarPlaneaciones({
        asignacionId: ASIGNACION_A,
        soloPendientes: true,
      });

      expect(res).toEqual(filas);
      expect(eqDocenteMock).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(eqAsignacionMock).toHaveBeenCalledWith(
        'asignacion_id',
        ASIGNACION_A,
      );
      expect(eqPendientesMock).toHaveBeenCalledWith('ejecutada', false);

      await expect(
        service.listarPlaneaciones({ asignacionId: 'bad-uuid' }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'VALIDATION_ERROR',
      );
    });

    it('crearPlaneacion verifica asignación del docente, limpia objetivo vacío a null e inserta con docente_id', async () => {
      const creada = crearPlaneacionRow({ objetivo_pedagogico: null });
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      const cargaMaybeSingle = vi.fn().mockResolvedValue({
        data: crearCargaRow(),
        error: null,
      });
      const cargaEqDocente = vi.fn().mockReturnValue({
        maybeSingle: cargaMaybeSingle,
      });
      const cargaEqId = vi.fn().mockReturnValue({
        eq: cargaEqDocente,
      });

      const planSingle = vi.fn().mockResolvedValue({
        data: creada,
        error: null,
      });
      const planSelect = vi.fn().mockReturnValue({
        single: planSingle,
      });
      const planInsert = vi.fn().mockReturnValue({
        select: planSelect,
      });

      const fromMock = vi.fn((table: string) => {
        if (table === 'carga_academica') {
          return { select: vi.fn().mockReturnValue({ eq: cargaEqId }) };
        }
        return { insert: planInsert };
      });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);
      const result = await service.crearPlaneacion({
        asignacion_id: ASIGNACION_A,
        fecha_clase: '2026-12-06',
        tema: '  Fracciones equivalentes  ',
        objetivo_pedagogico: '   ',
        recursos_urls: [
          { titulo: 'Guía', url: 'https://ejemplo.edu.co/guia.pdf' },
        ],
      });

      expect(result).toEqual(creada);
      expect(cargaEqId).toHaveBeenCalledWith('id', ASIGNACION_A);
      expect(cargaEqDocente).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(planInsert).toHaveBeenCalledWith({
        docente_id: DOCENTE_ID,
        asignacion_id: ASIGNACION_A,
        fecha_clase: '2026-12-06',
        tema: 'Fracciones equivalentes',
        objetivo_pedagogico: null,
        recursos_urls: [
          { titulo: 'Guía', url: 'https://ejemplo.edu.co/guia.pdf' },
        ],
        ejecutada: false,
      });
    });

    it('crearPlaneacion lanza DomainError NOT_FOUND si la asignación no pertenece al docente', async () => {
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });
      const cargaMaybeSingle = vi.fn().mockResolvedValue({
        data: null,
        error: null,
      });
      const cargaEqDocente = vi.fn().mockReturnValue({
        maybeSingle: cargaMaybeSingle,
      });
      const cargaEqId = vi.fn().mockReturnValue({
        eq: cargaEqDocente,
      });
      const planInsert = vi.fn();

      const client = {
        auth: { getUser: getUserMock },
        from: vi.fn((table: string) => {
          if (table === 'carga_academica') {
            return { select: vi.fn().mockReturnValue({ eq: cargaEqId }) };
          }
          return { insert: planInsert };
        }),
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);

      await expect(
        service.crearPlaneacion({
          asignacion_id: ASIGNACION_A,
          fecha_clase: '2026-12-06',
          tema: 'Tema válido',
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'NOT_FOUND',
      );
      expect(planInsert).not.toHaveBeenCalled();
    });

    it('actualizarPlaneacion verifica propiedad de planeación y asignación y filtra update por docente_id', async () => {
      const actualizada = crearPlaneacionRow({
        tema: 'Fracciones propias e impropias',
        ejecutada: true,
      });
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      // planeaciones.findById
      const planFindMaybeSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow(),
        error: null,
      });
      const planFindEqDocente = vi.fn().mockReturnValue({
        maybeSingle: planFindMaybeSingle,
      });
      const planFindEqId = vi.fn().mockReturnValue({
        eq: planFindEqDocente,
      });

      // planeaciones.update
      const planUpdateSingle = vi.fn().mockResolvedValue({
        data: actualizada,
        error: null,
      });
      const planUpdateSelect = vi.fn().mockReturnValue({
        single: planUpdateSingle,
      });
      const planUpdateEqDocente = vi.fn().mockReturnValue({
        select: planUpdateSelect,
      });
      const planUpdateEqId = vi.fn().mockReturnValue({
        eq: planUpdateEqDocente,
      });
      const planUpdate = vi.fn().mockReturnValue({
        eq: planUpdateEqId,
      });

      // carga_academica.findById
      const cargaMaybeSingle = vi.fn().mockResolvedValue({
        data: crearCargaRow(),
        error: null,
      });
      const cargaEqDocente = vi.fn().mockReturnValue({
        maybeSingle: cargaMaybeSingle,
      });
      const cargaEqId = vi.fn().mockReturnValue({
        eq: cargaEqDocente,
      });

      const client = {
        auth: { getUser: getUserMock },
        from: vi.fn((table: string) => {
          if (table === 'carga_academica') {
            return { select: vi.fn().mockReturnValue({ eq: cargaEqId }) };
          }
          return {
            select: vi.fn().mockReturnValue({ eq: planFindEqId }),
            update: planUpdate,
          };
        }),
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);
      const res = await service.actualizarPlaneacion({
        id: PLAN_ID,
        asignacion_id: ASIGNACION_A,
        fecha_clase: '2026-12-08',
        tema: '  Fracciones propias e impropias  ',
        objetivo_pedagogico: '  Diferenciar numerador y denominador.  ',
        recursos_urls: [],
        ejecutada: true,
      });

      expect(res).toEqual(actualizada);
      expect(planFindEqId).toHaveBeenCalledWith('id', PLAN_ID);
      expect(planFindEqDocente).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(cargaEqDocente).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(planUpdate).toHaveBeenCalledWith({
        asignacion_id: ASIGNACION_A,
        fecha_clase: '2026-12-08',
        tema: 'Fracciones propias e impropias',
        objetivo_pedagogico: 'Diferenciar numerador y denominador.',
        recursos_urls: [],
        ejecutada: true,
      });
      expect(planUpdateEqId).toHaveBeenCalledWith('id', PLAN_ID);
      expect(planUpdateEqDocente).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
    });

    it('cambiarEjecucionPlaneacion verifica propiedad y actualiza ejecutada con docente_id', async () => {
      const ejecutadaRow = crearPlaneacionRow({ ejecutada: true });
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      const findMaybeSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow(),
        error: null,
      });
      const findEqDocente = vi.fn().mockReturnValue({
        maybeSingle: findMaybeSingle,
      });
      const findEqId = vi.fn().mockReturnValue({
        eq: findEqDocente,
      });

      const updateSingle = vi.fn().mockResolvedValue({
        data: ejecutadaRow,
        error: null,
      });
      const updateSelect = vi.fn().mockReturnValue({
        single: updateSingle,
      });
      const updateEqDocente = vi.fn().mockReturnValue({
        select: updateSelect,
      });
      const updateEqId = vi.fn().mockReturnValue({
        eq: updateEqDocente,
      });
      const updateMock = vi.fn().mockReturnValue({
        eq: updateEqId,
      });

      const client = {
        auth: { getUser: getUserMock },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({ eq: findEqId }),
          update: updateMock,
        })),
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);
      const res = await service.cambiarEjecucionPlaneacion({
        id: PLAN_ID,
        ejecutada: true,
      });

      expect(res).toEqual(ejecutadaRow);
      expect(findEqDocente).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(updateMock).toHaveBeenCalledWith({ ejecutada: true });
      expect(updateEqId).toHaveBeenCalledWith('id', PLAN_ID);
      expect(updateEqDocente).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
    });

    it('eliminarPlaneacion verifica propiedad y ejecuta delete encadenando id y docente_id', async () => {
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      const findMaybeSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow(),
        error: null,
      });
      const findEqDocente = vi.fn().mockReturnValue({
        maybeSingle: findMaybeSingle,
      });
      const findEqId = vi.fn().mockReturnValue({
        eq: findEqDocente,
      });

      const deleteEqDocente = vi.fn().mockResolvedValue({ error: null });
      const deleteEqId = vi.fn().mockReturnValue({
        eq: deleteEqDocente,
      });
      const deleteMock = vi.fn().mockReturnValue({
        eq: deleteEqId,
      });

      const client = {
        auth: { getUser: getUserMock },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({ eq: findEqId }),
          delete: deleteMock,
        })),
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);
      await expect(
        service.eliminarPlaneacion({ id: PLAN_ID }),
      ).resolves.toBeUndefined();

      expect(findEqDocente).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(deleteEqId).toHaveBeenCalledWith('id', PLAN_ID);
      expect(deleteEqDocente).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
    });

    it('lanza DomainError UNAUTHORIZED sin sesión y DomainError NOT_FOUND si la planeación no existe al eliminar/cambiar estado', async () => {
      const noSessionClient = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: { message: 'Sin sesión' },
          }),
        },
        from: vi.fn(),
      } as unknown as SupabaseClient<Database>;

      const noSessionService = createPlaneacionService(noSessionClient);
      await expect(
        noSessionService.listarPlaneaciones(),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'UNAUTHORIZED',
      );

      const notFoundMaybeSingle = vi.fn().mockResolvedValue({
        data: null,
        error: null,
      });
      const notFoundEqDocente = vi.fn().mockReturnValue({
        maybeSingle: notFoundMaybeSingle,
      });
      const notFoundEqId = vi.fn().mockReturnValue({
        eq: notFoundEqDocente,
      });
      const deleteMock = vi.fn();

      const notFoundClient = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({ eq: notFoundEqId }),
          delete: deleteMock,
        })),
      } as unknown as SupabaseClient<Database>;

      const notFoundService = createPlaneacionService(notFoundClient);
      await expect(
        notFoundService.eliminarPlaneacion({ id: PLAN_ID }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'NOT_FOUND',
      );
      expect(deleteMock).not.toHaveBeenCalled();
    });
  });
});
