import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isDomainError } from '@/shared/errors/DomainError';
import type { Database, Tables } from '@/shared/supabase/types';
import {
  ConfiguracionAcademicaSchema,
  CrearActividadSchema,
  NotaSchema,
  PorcentajeActividadSchema,
  RegistrarCalificacionSchema,
} from '@/features/calificaciones/schemas/calificaciones.schema';
import { createCalificacionesService } from '@/features/calificaciones/services/calificaciones.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ASIGNACION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ASIGNACION_B_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const GRUPO_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const ACTIVIDAD_ID = '11111111-1111-4111-8111-111111111111';
const ACTIVIDAD_2_ID = '22222222-2222-4222-8222-222222222222';
const ACTIVIDAD_3_ID = '33333333-3333-4333-8333-333333333333';
const EST_1_ID = '44444444-4444-4444-8444-444444444444';
const EST_2_ID = '55555555-5555-4555-8555-555555555555';
const EST_EXTERNO_ID = '99999999-9999-4999-8999-999999999999';

type PostgrestErrorLike = { code: string; message: string };

function crearCargaRow(
  overrides: Partial<Tables<'carga_academica'>> = {},
): Tables<'carga_academica'> {
  return {
    id: ASIGNACION_ID,
    docente_id: DOCENTE_ID,
    grupo_id: GRUPO_ID,
    materia: 'Matemáticas',
    color_hex: '#2563EB',
    activa: true,
    created_at: '2026-01-15T10:00:00.000Z',
    ...overrides,
  };
}

function crearEstudianteRow(
  id: string,
  numero_lista: number,
  nombre_completo: string,
): Tables<'estudiantes'> {
  return {
    id,
    docente_id: DOCENTE_ID,
    grupo_id: GRUPO_ID,
    numero_lista,
    nombre_completo,
    activo: true,
    created_at: '2026-01-15T10:00:00.000Z',
  };
}

function crearConfigRow(
  overrides: Partial<Tables<'configuracion_academica'>> = {},
): Tables<'configuracion_academica'> {
  return {
    docente_id: DOCENTE_ID,
    cantidad_periodos: 4,
    nota_aprobatoria: 3.5,
    updated_at: '2026-12-06T12:00:00.000Z',
    ...overrides,
  };
}

function crearActividadRow(
  overrides: Partial<Tables<'actividades_evaluativas'>> = {},
): Tables<'actividades_evaluativas'> {
  return {
    id: ACTIVIDAD_ID,
    docente_id: DOCENTE_ID,
    asignacion_id: ASIGNACION_ID,
    periodo: 1,
    nombre: 'Quiz fracciones',
    porcentaje: 25,
    fecha: '2026-12-06',
    created_at: '2026-12-06T12:00:00.000Z',
    ...overrides,
  };
}

function crearCalificacionRow(
  overrides: Partial<Tables<'calificaciones'>> = {},
): Tables<'calificaciones'> {
  return {
    id: '66666666-6666-4666-8666-666666666666',
    docente_id: DOCENTE_ID,
    actividad_id: ACTIVIDAD_ID,
    estudiante_id: EST_1_ID,
    nota: 4.2,
    updated_at: '2026-12-06T12:00:00.000Z',
    ...overrides,
  };
}

type MockOptions = {
  authenticated?: boolean;
  configRow?: Tables<'configuracion_academica'> | null;
  configError?: PostgrestErrorLike | null;
  upsertConfigRow?: Tables<'configuracion_academica'>;
  upsertConfigError?: PostgrestErrorLike | null;
  cargaRow?: Tables<'carga_academica'> | null;
  estudiantes?: Tables<'estudiantes'>[];
  actividadById?: Tables<'actividades_evaluativas'> | null;
  actividadByIdError?: PostgrestErrorLike | null;
  actividadesPeriodo?: Tables<'actividades_evaluativas'>[];
  actividadesPeriodoError?: PostgrestErrorLike | null;
  actividadesDocente?: Tables<'actividades_evaluativas'>[];
  actividadesDocenteError?: PostgrestErrorLike | null;
  createdActividad?: Tables<'actividades_evaluativas'>;
  updatedActividad?: Tables<'actividades_evaluativas'>;
  deleteActividadError?: PostgrestErrorLike | null;
  calificacionesPorActividades?: Tables<'calificaciones'>[];
  calificacionesError?: PostgrestErrorLike | null;
  upsertCalificacionRow?: Tables<'calificaciones'>;
  upsertCalificacionError?: PostgrestErrorLike | null;
  upsertCalificacionesLoteRows?: Tables<'calificaciones'>[];
  upsertCalificacionesLoteError?: PostgrestErrorLike | null;
  deleteCalificacionError?: PostgrestErrorLike | null;
};

function crearSupabaseCalificacionesMock(options: MockOptions = {}) {
  const getUserMock = vi.fn().mockResolvedValue(
    options.authenticated === false
      ? { data: { user: null }, error: null }
      : { data: { user: { id: DOCENTE_ID } }, error: null },
  );

  // configuracion_academica
  const configMaybeSingleMock = vi.fn().mockResolvedValue({
    data: options.configRow === undefined ? null : options.configRow,
    error: options.configError ?? null,
  });
  const configSelectEqMock = vi.fn().mockReturnValue({
    maybeSingle: configMaybeSingleMock,
  });
  const configSelectMock = vi.fn().mockReturnValue({
    eq: configSelectEqMock,
  });

  const configUpsertSingleMock = vi.fn().mockResolvedValue({
    data: options.upsertConfigRow ?? crearConfigRow(),
    error: options.upsertConfigError ?? null,
  });
  const configUpsertSelectMock = vi.fn().mockReturnValue({
    single: configUpsertSingleMock,
  });
  const configUpsertMock = vi.fn().mockReturnValue({
    select: configUpsertSelectMock,
  });

  // carga_academica
  const cargaMaybeSingleMock = vi.fn().mockResolvedValue({
    data: options.cargaRow === undefined ? crearCargaRow() : options.cargaRow,
    error: null,
  });
  const cargaEqDocenteMock = vi.fn().mockReturnValue({
    maybeSingle: cargaMaybeSingleMock,
  });
  const cargaEqIdMock = vi.fn().mockReturnValue({
    eq: cargaEqDocenteMock,
  });
  const cargaSelectMock = vi.fn().mockReturnValue({
    eq: cargaEqIdMock,
  });

  // estudiantes
  const estEqActivoMock = vi.fn().mockResolvedValue({
    data: options.estudiantes ?? [
      crearEstudianteRow(EST_1_ID, 1, 'Ana Sofía Gómez'),
      crearEstudianteRow(EST_2_ID, 2, 'Bruno Díaz'),
    ],
    error: null,
  });
  const estOrderMock = vi.fn().mockReturnValue({
    eq: estEqActivoMock,
  });
  const estEqDocenteMock = vi.fn().mockReturnValue({
    order: estOrderMock,
  });
  const estEqGrupoMock = vi.fn().mockReturnValue({
    eq: estEqDocenteMock,
  });
  const estSelectMock = vi.fn().mockReturnValue({
    eq: estEqGrupoMock,
  });

  // actividades_evaluativas
  const actByIdMaybeSingleMock = vi.fn().mockResolvedValue({
    data:
      options.actividadById === undefined
        ? crearActividadRow()
        : options.actividadById,
    error: options.actividadByIdError ?? null,
  });
  const actByIdEqDocenteMock = vi.fn().mockReturnValue({
    maybeSingle: actByIdMaybeSingleMock,
  });

  const actPeriodoOrderCreatedMock = vi.fn().mockResolvedValue({
    data: options.actividadesPeriodo ?? [],
    error: options.actividadesPeriodoError ?? null,
  });
  const actPeriodoOrderFechaMock = vi.fn().mockReturnValue({
    order: actPeriodoOrderCreatedMock,
  });
  const actPeriodoEqPeriodoMock = vi.fn().mockReturnValue({
    order: actPeriodoOrderFechaMock,
  });
  const actPeriodoEqAsignacionMock = vi.fn().mockReturnValue({
    eq: actPeriodoEqPeriodoMock,
  });

  const actDocenteOrderCreatedMock = vi.fn().mockResolvedValue({
    data: options.actividadesDocente ?? [],
    error: options.actividadesDocenteError ?? null,
  });
  const actDocenteOrderFechaMock = vi.fn().mockReturnValue({
    order: actDocenteOrderCreatedMock,
  });
  const actDocenteOrderPeriodoMock = vi.fn().mockReturnValue({
    order: actDocenteOrderFechaMock,
  });
  const actDocenteInMock = vi.fn().mockReturnValue({
    order: actDocenteOrderPeriodoMock,
  });

  const actSelectEqFirstMock = vi.fn((col: string, val: string) => {
    if (col === 'id') {
      void val;
      return { eq: actByIdEqDocenteMock };
    }
    return {
      eq: actPeriodoEqAsignacionMock,
      in: actDocenteInMock,
      order: actDocenteOrderPeriodoMock,
    };
  });
  const actSelectMock = vi.fn().mockReturnValue({
    eq: actSelectEqFirstMock,
  });

  const actInsertSingleMock = vi.fn().mockResolvedValue({
    data: options.createdActividad ?? crearActividadRow(),
    error: null,
  });
  const actInsertSelectMock = vi.fn().mockReturnValue({
    single: actInsertSingleMock,
  });
  const actInsertMock = vi.fn().mockReturnValue({
    select: actInsertSelectMock,
  });

  const actUpdateSingleMock = vi.fn().mockResolvedValue({
    data: options.updatedActividad ?? crearActividadRow(),
    error: null,
  });
  const actUpdateSelectMock = vi.fn().mockReturnValue({
    single: actUpdateSingleMock,
  });
  const actUpdateEqDocenteMock = vi.fn().mockReturnValue({
    select: actUpdateSelectMock,
  });
  const actUpdateEqIdMock = vi.fn().mockReturnValue({
    eq: actUpdateEqDocenteMock,
  });
  const actUpdateMock = vi.fn().mockReturnValue({
    eq: actUpdateEqIdMock,
  });

  const actDeleteEqDocenteMock = vi.fn().mockResolvedValue({
    error: options.deleteActividadError ?? null,
  });
  const actDeleteEqIdMock = vi.fn().mockReturnValue({
    eq: actDeleteEqDocenteMock,
  });
  const actDeleteMock = vi.fn().mockReturnValue({
    eq: actDeleteEqIdMock,
  });

  // calificaciones
  const califInMock = vi.fn().mockResolvedValue({
    data: options.calificacionesPorActividades ?? [],
    error: options.calificacionesError ?? null,
  });
  const califSelectEqDocenteMock = vi.fn().mockReturnValue({
    in: califInMock,
  });
  const califSelectMock = vi.fn().mockReturnValue({
    eq: califSelectEqDocenteMock,
  });

  const califUpsertSingleMock = vi.fn().mockResolvedValue({
    data: options.upsertCalificacionRow ?? crearCalificacionRow(),
    error: options.upsertCalificacionError ?? null,
  });
  const califUpsertMock = vi.fn((payload: unknown) => {
    const esLote = Array.isArray(payload);
    return {
      select: vi.fn().mockImplementation(() => {
        if (esLote) {
          return Promise.resolve({
            data: options.upsertCalificacionesLoteRows ?? [],
            error: options.upsertCalificacionesLoteError ?? null,
          });
        }
        return { single: califUpsertSingleMock };
      }),
    };
  });

  const califDeleteEqEstudianteMock = vi.fn().mockResolvedValue({
    error: options.deleteCalificacionError ?? null,
  });
  const califDeleteEqActividadMock = vi.fn().mockReturnValue({
    eq: califDeleteEqEstudianteMock,
  });
  const califDeleteEqDocenteMock = vi.fn().mockReturnValue({
    eq: califDeleteEqActividadMock,
  });
  const califDeleteMock = vi.fn().mockReturnValue({
    eq: califDeleteEqDocenteMock,
  });

  const fromMock = vi.fn((table: string) => {
    if (table === 'configuracion_academica') {
      return {
        select: configSelectMock,
        upsert: configUpsertMock,
      };
    }
    if (table === 'carga_academica') {
      return {
        select: cargaSelectMock,
      };
    }
    if (table === 'estudiantes') {
      return {
        select: estSelectMock,
      };
    }
    if (table === 'actividades_evaluativas') {
      return {
        select: actSelectMock,
        insert: actInsertMock,
        update: actUpdateMock,
        delete: actDeleteMock,
      };
    }
    if (table === 'calificaciones') {
      return {
        select: califSelectMock,
        upsert: califUpsertMock,
        delete: califDeleteMock,
      };
    }
    throw new Error(`Tabla no mockeada: ${table}`);
  });

  const client = {
    auth: { getUser: getUserMock },
    from: fromMock,
  } as unknown as SupabaseClient<Database>;

  return {
    client,
    spies: {
      getUserMock,
      fromMock,
      configSelectEqMock,
      configUpsertMock,
      cargaEqDocenteMock,
      estEqDocenteMock,
      actSelectEqFirstMock,
      actByIdEqDocenteMock,
      actInsertMock,
      actUpdateEqDocenteMock,
      actDeleteEqDocenteMock,
      califSelectEqDocenteMock,
      califUpsertMock,
      califDeleteEqDocenteMock,
    },
  };
}

describe('calificaciones — esquemas Zod y createCalificacionesService (S6)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('esquemas Zod', () => {
    it('ConfiguracionAcademicaSchema acepta 3 o 4 periodos, aplica default 3.0 y valida nota 1.0..5.0 con máx. 1 decimal', () => {
      const tresPeriodosDefault = ConfiguracionAcademicaSchema.safeParse({
        cantidad_periodos: 3,
      });
      expect(tresPeriodosDefault.success).toBe(true);
      if (tresPeriodosDefault.success) {
        expect(tresPeriodosDefault.data).toEqual({
          cantidad_periodos: 3,
          nota_aprobatoria: 3.0,
        });
      }

      const cuatroPeriodos = ConfiguracionAcademicaSchema.safeParse({
        cantidad_periodos: 4,
        nota_aprobatoria: 3.5,
      });
      expect(cuatroPeriodos.success).toBe(true);

      expect(
        ConfiguracionAcademicaSchema.safeParse({
          cantidad_periodos: 2,
          nota_aprobatoria: 3.0,
        }).success,
      ).toBe(false);
      expect(
        ConfiguracionAcademicaSchema.safeParse({
          cantidad_periodos: 5,
          nota_aprobatoria: 3.0,
        }).success,
      ).toBe(false);
      expect(
        ConfiguracionAcademicaSchema.safeParse({
          cantidad_periodos: 3,
          nota_aprobatoria: 3.25,
        }).success,
      ).toBe(false);
      expect(
        ConfiguracionAcademicaSchema.safeParse({
          cantidad_periodos: 3,
          nota_aprobatoria: 5.1,
        }).success,
      ).toBe(false);
    });

    it('PorcentajeActividadSchema y CrearActividadSchema validan 0.01..100 con máximo 2 decimales', () => {
      expect(PorcentajeActividadSchema.safeParse(0.01).success).toBe(true);
      expect(PorcentajeActividadSchema.safeParse(33.33).success).toBe(true);
      expect(PorcentajeActividadSchema.safeParse(100).success).toBe(true);

      expect(PorcentajeActividadSchema.safeParse(0).success).toBe(false);
      expect(PorcentajeActividadSchema.safeParse(100.01).success).toBe(false);
      expect(PorcentajeActividadSchema.safeParse(12.345).success).toBe(false);

      const valida = CrearActividadSchema.safeParse({
        asignacion_id: ASIGNACION_ID,
        periodo: 1,
        nombre: '  Quiz de fracciones  ',
        porcentaje: 25.5,
        fecha: '2026-12-06',
      });
      expect(valida.success).toBe(true);
      if (valida.success) {
        expect(valida.data.nombre).toBe('Quiz de fracciones');
      }

      expect(
        CrearActividadSchema.safeParse({
          asignacion_id: ASIGNACION_ID,
          periodo: 1,
          nombre: 'A',
          porcentaje: 25,
          fecha: '2026-12-06',
        }).success,
      ).toBe(false);
    });

    it('NotaSchema y RegistrarCalificacionSchema aceptan 1.0..5.0 (1 decimal) y rechazan 0.9, 5.1, 3.25 y NaN', () => {
      expect(NotaSchema.safeParse(1.0).success).toBe(true);
      expect(NotaSchema.safeParse(3.5).success).toBe(true);
      expect(NotaSchema.safeParse(5.0).success).toBe(true);

      expect(NotaSchema.safeParse(0.9).success).toBe(false);
      expect(NotaSchema.safeParse(5.1).success).toBe(false);
      expect(NotaSchema.safeParse(3.25).success).toBe(false);
      expect(NotaSchema.safeParse(Number.NaN).success).toBe(false);

      expect(
        RegistrarCalificacionSchema.safeParse({
          actividad_id: ACTIVIDAD_ID,
          estudiante_id: EST_1_ID,
          nota: 4.5,
        }).success,
      ).toBe(true);

      expect(
        RegistrarCalificacionSchema.safeParse({
          actividad_id: 'no-uuid',
          estudiante_id: EST_1_ID,
          nota: 4.5,
        }).success,
      ).toBe(false);
    });
  });

  describe('configuracion académica', () => {
    it('obtenerConfiguracionAcademica retorna valores de BD y hace fallback seguro cuando no hay fila o ante 42P01/PGRST205', async () => {
      const mockBd = crearSupabaseCalificacionesMock({
        configRow: crearConfigRow({
          cantidad_periodos: 4,
          nota_aprobatoria: 3.5,
        }),
      });
      const serviceBd = createCalificacionesService(mockBd.client);
      await expect(serviceBd.obtenerConfiguracionAcademica()).resolves.toEqual({
        cantidad_periodos: 4,
        nota_aprobatoria: 3.5,
      });
      expect(mockBd.spies.configSelectEqMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );

      const mockSinFila = crearSupabaseCalificacionesMock({ configRow: null });
      await expect(
        createCalificacionesService(
          mockSinFila.client,
        ).obtenerConfiguracionAcademica(),
      ).resolves.toEqual({
        cantidad_periodos: 3,
        nota_aprobatoria: 3.0,
      });

      const mock42P01 = crearSupabaseCalificacionesMock({
        configError: { code: '42P01', message: 'relation does not exist' },
      });
      await expect(
        createCalificacionesService(
          mock42P01.client,
        ).obtenerConfiguracionAcademica(),
      ).resolves.toEqual({
        cantidad_periodos: 3,
        nota_aprobatoria: 3.0,
      });

      const mockPgrst205 = crearSupabaseCalificacionesMock({
        configError: { code: 'PGRST205', message: 'table not found' },
      });
      await expect(
        createCalificacionesService(
          mockPgrst205.client,
        ).obtenerConfiguracionAcademica(),
      ).resolves.toEqual({
        cantidad_periodos: 3,
        nota_aprobatoria: 3.0,
      });
    });

    it('guardarConfiguracionAcademica verifica auth.getUser(), hace upsert con docente_id y lanza DOMAIN_RULE si falta migración', async () => {
      const mockOk = crearSupabaseCalificacionesMock({
        upsertConfigRow: crearConfigRow({
          cantidad_periodos: 4,
          nota_aprobatoria: 3.2,
        }),
      });
      const result = await createCalificacionesService(
        mockOk.client,
      ).guardarConfiguracionAcademica({
        cantidad_periodos: 4,
        nota_aprobatoria: 3.2,
      });

      expect(mockOk.spies.getUserMock).toHaveBeenCalledTimes(1);
      expect(mockOk.spies.configUpsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          docente_id: DOCENTE_ID,
          cantidad_periodos: 4,
          nota_aprobatoria: 3.2,
        }),
        { onConflict: 'docente_id' },
      );
      expect(result).toEqual({
        cantidad_periodos: 4,
        nota_aprobatoria: 3.2,
      });

      const mockSinMigracion = crearSupabaseCalificacionesMock({
        upsertConfigError: { code: '42P01', message: 'missing table' },
      });
      try {
        await createCalificacionesService(
          mockSinMigracion.client,
        ).guardarConfiguracionAcademica({
          cantidad_periodos: 3,
          nota_aprobatoria: 3.0,
        });
        expect.fail('Debía lanzar DomainError DOMAIN_RULE');
      } catch (err) {
        expect(isDomainError(err)).toBe(true);
        if (isDomainError(err)) {
          expect(err.code).toBe('DOMAIN_RULE');
          expect(err.message).toContain('migración de calificaciones');
        }
      }
    });
  });

  describe('actividades evaluativas', () => {
    it('crearActividadEvaluativa verifica docente_id, crea dentro del 100% y rechaza periodo superior o suma > 100%', async () => {
      const mockCrear = crearSupabaseCalificacionesMock({
        configRow: crearConfigRow({ cantidad_periodos: 3, nota_aprobatoria: 3.0 }),
        actividadesPeriodo: [
          crearActividadRow({ id: ACTIVIDAD_2_ID, porcentaje: 60 }),
        ],
        createdActividad: crearActividadRow({
          id: ACTIVIDAD_ID,
          porcentaje: 40,
          nombre: 'Evaluación final',
        }),
      });
      const service = createCalificacionesService(mockCrear.client);

      const creada = await service.crearActividadEvaluativa({
        asignacion_id: ASIGNACION_ID,
        periodo: 3,
        nombre: 'Evaluación final',
        porcentaje: 40,
        fecha: '2026-12-06',
      });

      expect(creada.porcentaje).toBe(40);
      expect(mockCrear.spies.cargaEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(mockCrear.spies.actSelectEqFirstMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(mockCrear.spies.actInsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          docente_id: DOCENTE_ID,
          asignacion_id: ASIGNACION_ID,
          periodo: 3,
          porcentaje: 40,
        }),
      );

      // Periodo > cantidad_periodos (4 > 3)
      await expect(
        service.crearActividadEvaluativa({
          asignacion_id: ASIGNACION_ID,
          periodo: 4,
          nombre: 'Extra',
          porcentaje: 10,
          fecha: '2026-12-06',
        }),
      ).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });

      // Suma > 100% (60 + 40.01 = 100.01)
      await expect(
        service.crearActividadEvaluativa({
          asignacion_id: ASIGNACION_ID,
          periodo: 2,
          nombre: 'Excedida',
          porcentaje: 40.01,
          fecha: '2026-12-06',
        }),
      ).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    });

    it('actualizarActividadEvaluativa verifica docente_id, excluye la propia actividad del tope y rechaza > 100% o periodo inválido', async () => {
      const mockActualizar = crearSupabaseCalificacionesMock({
        configRow: crearConfigRow({ cantidad_periodos: 3, nota_aprobatoria: 3.0 }),
        actividadById: crearActividadRow({
          id: ACTIVIDAD_ID,
          porcentaje: 30,
          periodo: 1,
        }),
        actividadesPeriodo: [
          crearActividadRow({ id: ACTIVIDAD_ID, porcentaje: 30 }),
          crearActividadRow({ id: ACTIVIDAD_2_ID, porcentaje: 50 }),
        ],
        updatedActividad: crearActividadRow({
          id: ACTIVIDAD_ID,
          porcentaje: 50,
          nombre: 'Proyecto ajustado',
        }),
      });
      const service = createCalificacionesService(mockActualizar.client);

      // 50 (existente act-2) + 50 (nuevo act-1) = 100% permitido
      const actualizada = await service.actualizarActividadEvaluativa({
        id: ACTIVIDAD_ID,
        periodo: 1,
        nombre: 'Proyecto ajustado',
        porcentaje: 50,
        fecha: '2026-12-06',
      });
      expect(actualizada.porcentaje).toBe(50);
      expect(mockActualizar.spies.actByIdEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(mockActualizar.spies.actUpdateEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );

      // 50 (act-2) + 50.01 = 100.01% -> VALIDATION_ERROR
      await expect(
        service.actualizarActividadEvaluativa({
          id: ACTIVIDAD_ID,
          periodo: 1,
          nombre: 'Excedida',
          porcentaje: 50.01,
          fecha: '2026-12-06',
        }),
      ).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });

      // Periodo 4 > 3 configurados -> VALIDATION_ERROR
      await expect(
        service.actualizarActividadEvaluativa({
          id: ACTIVIDAD_ID,
          periodo: 4,
          nombre: 'Periodo inválido',
          porcentaje: 20,
          fecha: '2026-12-06',
        }),
      ).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    });

    it('eliminarActividadEvaluativa verifica pertenencia y filtra por docente_id al eliminar', async () => {
      const mockOk = crearSupabaseCalificacionesMock({
        actividadById: crearActividadRow({ id: ACTIVIDAD_ID }),
      });

      await createCalificacionesService(
        mockOk.client,
      ).eliminarActividadEvaluativa({
        id: ACTIVIDAD_ID,
      });

      expect(mockOk.spies.actByIdEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(mockOk.spies.actDeleteEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );

      const mockNoExiste = crearSupabaseCalificacionesMock({
        actividadById: null,
      });
      await expect(
        createCalificacionesService(
          mockNoExiste.client,
        ).eliminarActividadEvaluativa({
          id: ACTIVIDAD_ID,
        }),
      ).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });
  });

  describe('calificaciones individuales, por lote y dashboard', () => {
    it('registrarCalificacion valida sesión, docente_id y rechaza FORBIDDEN si el estudiante no pertenece al grupo activo', async () => {
      const mockSinSesion = crearSupabaseCalificacionesMock({
        authenticated: false,
      });
      await expect(
        createCalificacionesService(
          mockSinSesion.client,
        ).registrarCalificacion({
          actividad_id: ACTIVIDAD_ID,
          estudiante_id: EST_1_ID,
          nota: 4.2,
        }),
      ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });

      const mockOk = crearSupabaseCalificacionesMock({
        upsertCalificacionRow: crearCalificacionRow({ nota: 4.2 }),
      });
      const service = createCalificacionesService(mockOk.client);

      const guardada = await service.registrarCalificacion({
        actividad_id: ACTIVIDAD_ID,
        estudiante_id: EST_1_ID,
        nota: 4.2,
      });
      expect(guardada.nota).toBe(4.2);
      expect(mockOk.spies.estEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(mockOk.spies.califUpsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          docente_id: DOCENTE_ID,
          actividad_id: ACTIVIDAD_ID,
          estudiante_id: EST_1_ID,
          nota: 4.2,
        }),
        { onConflict: 'actividad_id,estudiante_id' },
      );

      // Estudiante externo -> FORBIDDEN
      await expect(
        service.registrarCalificacion({
          actividad_id: ACTIVIDAD_ID,
          estudiante_id: EST_EXTERNO_ID,
          nota: 4.0,
        }),
      ).rejects.toMatchObject({
        code: 'FORBIDDEN',
      });
    });

    it('registrarCalificacionesLote verifica docente_id, rechaza UNAUTHORIZED sin sesión y FORBIDDEN ante estudiante ajeno al grupo', async () => {
      const mockSinSesion = crearSupabaseCalificacionesMock({
        authenticated: false,
      });
      await expect(
        createCalificacionesService(
          mockSinSesion.client,
        ).registrarCalificacionesLote({
          actividad_id: ACTIVIDAD_ID,
          calificaciones: [{ estudiante_id: EST_1_ID, nota: 4.0 }],
        }),
      ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });

      const mockLote = crearSupabaseCalificacionesMock({
        upsertCalificacionesLoteRows: [
          crearCalificacionRow({ estudiante_id: EST_1_ID, nota: 4.5 }),
          crearCalificacionRow({
            id: '77777777-7777-4777-8777-777777777777',
            estudiante_id: EST_2_ID,
            nota: 3.1,
          }),
        ],
      });
      const service = createCalificacionesService(mockLote.client);

      const lote = await service.registrarCalificacionesLote({
        actividad_id: ACTIVIDAD_ID,
        calificaciones: [
          { estudiante_id: EST_1_ID, nota: 4.5 },
          { estudiante_id: EST_2_ID, nota: 3.1 },
        ],
      });
      expect(lote).toHaveLength(2);
      expect(mockLote.spies.califUpsertMock).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            docente_id: DOCENTE_ID,
            actividad_id: ACTIVIDAD_ID,
            estudiante_id: EST_1_ID,
            nota: 4.5,
          }),
          expect.objectContaining({
            docente_id: DOCENTE_ID,
            actividad_id: ACTIVIDAD_ID,
            estudiante_id: EST_2_ID,
            nota: 3.1,
          }),
        ],
        { onConflict: 'actividad_id,estudiante_id' },
      );

      await expect(
        service.registrarCalificacionesLote({
          actividad_id: ACTIVIDAD_ID,
          calificaciones: [
            { estudiante_id: EST_1_ID, nota: 4.5 },
            { estudiante_id: EST_EXTERNO_ID, nota: 3.0 },
          ],
        }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });

    it('eliminarCalificacion verifica actividad del docente y elimina filtrando por docente_id', async () => {
      const mockOk = crearSupabaseCalificacionesMock({});
      await createCalificacionesService(mockOk.client).eliminarCalificacion({
        actividad_id: ACTIVIDAD_ID,
        estudiante_id: EST_1_ID,
      });

      expect(mockOk.spies.actByIdEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(mockOk.spies.califDeleteEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
    });

    it('obtenerResumenDashboardPorAsignacion consolida el periodo activo más alto y hace fallback {} ante 42P01/PGRST205', async () => {
      const mockDashboard = crearSupabaseCalificacionesMock({
        configRow: crearConfigRow({
          cantidad_periodos: 3,
          nota_aprobatoria: 3.0,
        }),
        actividadesDocente: [
          // Periodo 1 (anterior, debe quedar fuera al existir periodo 2)
          crearActividadRow({
            id: ACTIVIDAD_ID,
            asignacion_id: ASIGNACION_ID,
            periodo: 1,
            porcentaje: 100,
          }),
          // Periodo 2 (activo)
          crearActividadRow({
            id: ACTIVIDAD_2_ID,
            asignacion_id: ASIGNACION_ID,
            periodo: 2,
            porcentaje: 40,
          }),
          crearActividadRow({
            id: ACTIVIDAD_3_ID,
            asignacion_id: ASIGNACION_ID,
            periodo: 2,
            porcentaje: 20,
          }),
        ],
        calificacionesPorActividades: [
          crearCalificacionRow({
            actividad_id: ACTIVIDAD_2_ID,
            estudiante_id: EST_1_ID,
            nota: 4.0,
          }),
          crearCalificacionRow({
            id: '88888888-8888-4888-8888-888888888888',
            actividad_id: ACTIVIDAD_3_ID,
            estudiante_id: EST_2_ID,
            nota: 3.0,
          }),
        ],
      });

      const service = createCalificacionesService(mockDashboard.client);
      expect(
        await service.obtenerResumenDashboardPorAsignacion([]),
      ).toEqual({});

      const resumen = await service.obtenerResumenDashboardPorAsignacion([
        ASIGNACION_ID,
        ASIGNACION_B_ID,
      ]);

      expect(mockDashboard.spies.califSelectEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(resumen[ASIGNACION_ID]).toEqual({
        periodoActivo: 2,
        totalActividades: 2,
        porcentajeConfigurado: 60,
        promedioGeneral: 3.5,
        notaAprobatoria: 3.0,
      });
      expect(resumen[ASIGNACION_B_ID]).toBeUndefined();

      // Fallback {} ante 42P01
      const mock42P01 = crearSupabaseCalificacionesMock({
        actividadesDocenteError: {
          code: '42P01',
          message: 'relation does not exist',
        },
      });
      await expect(
        createCalificacionesService(
          mock42P01.client,
        ).obtenerResumenDashboardPorAsignacion([ASIGNACION_ID]),
      ).resolves.toEqual({});

      // Fallback {} ante PGRST205
      const mockPgrst205 = crearSupabaseCalificacionesMock({
        actividadesDocenteError: {
          code: 'PGRST205',
          message: 'table not found',
        },
      });
      await expect(
        createCalificacionesService(
          mockPgrst205.client,
        ).obtenerResumenDashboardPorAsignacion([ASIGNACION_ID]),
      ).resolves.toEqual({});
    });
  });
});
