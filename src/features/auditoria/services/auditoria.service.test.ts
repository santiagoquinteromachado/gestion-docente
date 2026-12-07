import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DomainError } from '@/shared/errors/DomainError';
import type { Database } from '@/shared/supabase/types';
import type {
  AsistenciaAuditoriaRow,
  CargaAuditoriaCatalogo,
  EstudianteAuditoriaCatalogo,
  GrupoAuditoriaCatalogo,
  ObservacionAuditoriaRow,
  PlaneacionAuditoriaRow,
} from '@/features/auditoria/repositories/auditoria.repository';
import {
  FiltroAuditoriaSchema,
  TipoExportacionCsvSchema,
  obtenerRangoAuditoriaPorDefecto,
} from '@/features/auditoria/schemas/auditoria.schema';
import {
  calcularMetricasAuditoria,
  createAuditoriaService,
  filtrarRegistrosAuditoriaPorTexto,
  type AsistenciaFiltrable,
  type ObservacionFiltrable,
  type PlaneacionFiltrable,
} from '@/features/auditoria/services/auditoria.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const GRUPO_A = '11111111-1111-4111-8111-111111111111';
const GRUPO_B = '22222222-2222-4222-8222-222222222222';
const GRUPO_AJENO = '33333333-3333-4333-8333-333333333333';
const ASIGNACION_A1 = '44444444-4444-4444-8444-444444444444';
const ASIGNACION_A2 = '55555555-5555-4555-8555-555555555555';
const ASIGNACION_B1 = '66666666-6666-4666-8666-666666666666';
const ASIGNACION_AJENA = '77777777-7777-4777-8777-777777777777';
const ESTUDIANTE_1 = '88888888-8888-4888-8888-888888888888';
const ESTUDIANTE_AJENO = '99999999-9999-4999-8999-999999999999';
const PLAN_ID = 'abababab-abab-4bab-8bab-abababababab';

type QueryResult<T> = {
  data: T | null;
  error: { message: string } | null;
};

type SelectChainRecorder = {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  gte: ReturnType<typeof vi.fn>;
  lte: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
};

function createSelectChain<T>(result: QueryResult<T>): SelectChainRecorder {
  let orderCalls = 0;
  const chain: SelectChainRecorder = {
    select: vi.fn(),
    eq: vi.fn(),
    gte: vi.fn(),
    lte: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
  };

  chain.select.mockImplementation(() => {
    orderCalls = 0;
    return chain;
  });
  chain.eq.mockReturnValue(chain);
  chain.gte.mockReturnValue(chain);
  chain.lte.mockReturnValue(chain);
  chain.in.mockReturnValue(chain);
  chain.order.mockImplementation(() => {
    orderCalls += 1;
    if (orderCalls >= 2) {
      return Promise.resolve(result);
    }
    return chain;
  });

  return chain;
}

describe('auditoria — esquemas, rango Bogotá, métricas, filtro y servicio (S4)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('FiltroAuditoriaSchema y TipoExportacionCsvSchema', () => {
    it('valida fechas YYYY-MM-DD, aplica defaults de busqueda e incluirAnuladas y rechaza fechaInicio > fechaFin o UUIDs inválidos', () => {
      const ok = FiltroAuditoriaSchema.safeParse({
        fechaInicio: ' 2026-12-01 ',
        fechaFin: ' 2026-12-07 ',
        grupoId: GRUPO_A,
      });

      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data).toEqual({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          grupoId: GRUPO_A,
          busqueda: '',
          incluirAnuladas: true,
        });
      }

      const rangoInvertido = FiltroAuditoriaSchema.safeParse({
        fechaInicio: '2026-12-10',
        fechaFin: '2026-12-05',
      });
      expect(rangoInvertido.success).toBe(false);

      const fechaInexistente = FiltroAuditoriaSchema.safeParse({
        fechaInicio: '2026-02-30',
        fechaFin: '2026-03-01',
      });
      expect(fechaInexistente.success).toBe(false);

      expect(
        FiltroAuditoriaSchema.safeParse({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          grupoId: 'no-uuid',
        }).success,
      ).toBe(false);

      expect(
        FiltroAuditoriaSchema.safeParse({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          asignacionId: '123',
        }).success,
      ).toBe(false);

      expect(
        FiltroAuditoriaSchema.safeParse({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          estudianteId: 'abc',
        }).success,
      ).toBe(false);

      expect(TipoExportacionCsvSchema.safeParse('CONSOLIDADO').success).toBe(
        true,
      );
      expect(TipoExportacionCsvSchema.safeParse('PDF').success).toBe(false);
    });
  });

  describe('obtenerRangoAuditoriaPorDefecto', () => {
    it('calcula inicio de mes y fecha fin en America/Bogota sin salto de día UTC después de las 19:00 COT', () => {
      // 2026-12-01 02:30 UTC corresponde a 2026-11-30 21:30 en America/Bogota (UTC-5)
      const cambioMesNocturno = new Date('2026-12-01T02:30:00.000Z');
      expect(obtenerRangoAuditoriaPorDefecto(cambioMesNocturno)).toEqual({
        fechaInicio: '2026-11-01',
        fechaFin: '2026-11-30',
      });

      // 2026-12-08 02:00 UTC corresponde a 2026-12-07 21:00 en America/Bogota (UTC-5)
      const nocheBogota = new Date('2026-12-08T02:00:00.000Z');
      expect(obtenerRangoAuditoriaPorDefecto(nocheBogota)).toEqual({
        fechaInicio: '2026-12-01',
        fechaFin: '2026-12-07',
      });
    });
  });

  describe('calcularMetricasAuditoria', () => {
    it('calcula conteos por estado en asistencias, observaciones y planeaciones incluyendo porcentaje 0% cuando total === 0', () => {
      const vacias = calcularMetricasAuditoria({
        asistencias: [],
        observaciones: [],
        planeaciones: [],
      });

      expect(vacias).toEqual({
        asistencias: { total: 0, presente: 0, ausente: 0, tardanza: 0, excusa: 0 },
        observaciones: {
          total: 0,
          activas: 0,
          pendientesRevisionPc: 0,
          formalizadas: 0,
          anuladas: 0,
        },
        planeaciones: {
          total: 0,
          ejecutadas: 0,
          pendientes: 0,
          porcentajeEjecucion: 0,
        },
      });

      const pobladas = calcularMetricasAuditoria({
        asistencias: [
          { estado: 'PRESENTE' },
          { estado: 'AUSENTE' },
          { estado: 'AUSENTE' },
          { estado: 'TARDANZA' },
          { estado: 'EXCUSA' },
        ],
        observaciones: [
          { revisada_en_pc: false, anulada: false },
          { revisada_en_pc: true, anulada: false },
          { revisada_en_pc: true, anulada: true },
        ],
        planeaciones: [
          { ejecutada: true },
          { ejecutada: true },
          { ejecutada: false },
        ],
      });

      expect(pobladas).toEqual({
        asistencias: { total: 5, presente: 1, ausente: 2, tardanza: 1, excusa: 1 },
        observaciones: {
          total: 3,
          activas: 2,
          pendientesRevisionPc: 1,
          formalizadas: 1,
          anuladas: 1,
        },
        planeaciones: {
          total: 3,
          ejecutadas: 2,
          pendientes: 1,
          porcentajeEjecucion: 67,
        },
      });
    });
  });

  describe('filtrarRegistrosAuditoriaPorTexto', () => {
    const asistencias: AsistenciaFiltrable[] = [
      {
        estado: 'EXCUSA',
        observacion_excusa: 'Cita médica pediátrica',
        estudiante: { nombre_completo: 'Sofía Ramírez' },
        carga: { materia: 'Matemáticas', grupo: { nombre: '4°A' } },
      },
      {
        estado: 'AUSENTE',
        observacion_excusa: null,
        estudiante: { nombre_completo: 'Mateo Díaz' },
        carga: { materia: 'Lenguaje', grupo: { nombre: '5°B' } },
      },
    ];

    const observaciones: ObservacionFiltrable[] = [
      {
        categoria: 'CONVIVENCIA',
        nota_rapida: 'Registro repetido',
        detalle_formal: null,
        motivo_anulacion: 'Duplicado al sincronizar teléfono',
        revisada_en_pc: false,
        anulada: true,
        estudiante: { nombre_completo: 'Camila Núñez' },
        carga: { materia: 'Ciencias', grupo: { nombre: '4°A' } },
      },
      {
        categoria: 'ACADEMICA',
        nota_rapida: 'Sobresaliente en exposición',
        detalle_formal: 'Argumentación clara sobre fracciones.',
        motivo_anulacion: null,
        revisada_en_pc: true,
        anulada: false,
        estudiante: { nombre_completo: 'Lucía Torres' },
        carga: { materia: 'Matemáticas', grupo: { nombre: '4°A' } },
      },
    ];

    const planeaciones: PlaneacionFiltrable[] = [
      {
        tema: 'Fracciones homogéneas',
        objetivo_pedagogico: 'Sumar fracciones con igual denominador',
        ejecutada: true,
        carga: { materia: 'Matemáticas', grupo: { nombre: '4°A' } },
      },
      {
        tema: 'Lectura inferencial',
        objetivo_pedagogico: 'Deducir intención del autor',
        ejecutada: false,
        carga: { materia: 'Lenguaje', grupo: { nombre: '5°B' } },
      },
    ];

    it('busca sin distinguir tildes ni mayúsculas en asistencias, observaciones (incluido motivo_anulacion) y planeaciones', () => {
      const porExcusa = filtrarRegistrosAuditoriaPorTexto(
        { asistencias, observaciones, planeaciones },
        '  PEDIATRICA ',
      );
      expect(porExcusa.asistencias).toHaveLength(1);
      expect(porExcusa.asistencias[0]?.estudiante?.nombre_completo).toBe(
        'Sofía Ramírez',
      );
      expect(porExcusa.observaciones).toHaveLength(0);
      expect(porExcusa.planeaciones).toHaveLength(0);

      const porMotivoAnulacion = filtrarRegistrosAuditoriaPorTexto(
        { asistencias, observaciones, planeaciones },
        'telefono',
      );
      expect(porMotivoAnulacion.observaciones).toHaveLength(1);
      expect(
        porMotivoAnulacion.observaciones[0]?.estudiante?.nombre_completo,
      ).toBe('Camila Núñez');

      const porTema = filtrarRegistrosAuditoriaPorTexto(
        { asistencias, observaciones, planeaciones },
        'HOMOGENEAS',
      );
      expect(porTema.planeaciones).toHaveLength(1);
      expect(porTema.planeaciones[0]?.tema).toBe('Fracciones homogéneas');

      const sinFiltro = filtrarRegistrosAuditoriaPorTexto(
        { asistencias, observaciones, planeaciones },
        '   ',
      );
      expect(sinFiltro.asistencias).toHaveLength(2);
      expect(sinFiltro.observaciones).toHaveLength(2);
      expect(sinFiltro.planeaciones).toHaveLength(2);
    });
  });

  describe('createAuditoriaService', () => {
    function buildCatalogos(): {
      grupos: GrupoAuditoriaCatalogo[];
      cargas: CargaAuditoriaCatalogo[];
      estudiantes: EstudianteAuditoriaCatalogo[];
    } {
      const grupoA: GrupoAuditoriaCatalogo = {
        id: GRUPO_A,
        nombre: '4°A',
        anio_lectivo: 2026,
      };
      const grupoB: GrupoAuditoriaCatalogo = {
        id: GRUPO_B,
        nombre: '5°B',
        anio_lectivo: 2026,
      };

      return {
        grupos: [grupoA, grupoB],
        cargas: [
          {
            id: ASIGNACION_A1,
            grupo_id: GRUPO_A,
            materia: 'Matemáticas',
            color_hex: '#16a34a',
            activa: true,
            grupo: grupoA,
          },
          {
            id: ASIGNACION_A2,
            grupo_id: GRUPO_A,
            materia: 'Ciencias',
            color_hex: '#0284c7',
            activa: true,
            grupo: grupoA,
          },
          {
            id: ASIGNACION_B1,
            grupo_id: GRUPO_B,
            materia: 'Lenguaje',
            color_hex: '#9333ea',
            activa: true,
            grupo: grupoB,
          },
        ],
        estudiantes: [
          {
            id: ESTUDIANTE_1,
            grupo_id: GRUPO_A,
            numero_lista: 1,
            nombre_completo: 'Sofía Martínez',
            activo: true,
          },
        ],
      };
    }

    it('consultarReporteAuditoria verifica sesión, filtra por docente_id en catálogos y 3 tablas, resuelve asignacionIdsPermitidas y normaliza recursos', async () => {
      const catalogos = buildCatalogos();
      const storagePath = `${DOCENTE_ID}/planeaciones/${PLAN_ID}/123-guia.pdf`;

      const asistenciasRows: AsistenciaAuditoriaRow[] = [
        {
          id: 'asist-1',
          docente_id: DOCENTE_ID,
          asignacion_id: ASIGNACION_A1,
          estudiante_id: ESTUDIANTE_1,
          fecha: '2026-12-06',
          estado: 'AUSENTE',
          observacion_excusa: null,
          created_at: '2026-12-06T12:00:00.000Z',
          updated_at: '2026-12-06T12:00:00.000Z',
          estudiante: {
            id: ESTUDIANTE_1,
            numero_lista: 1,
            nombre_completo: 'Sofía Martínez',
            grupo_id: GRUPO_A,
          },
          carga: {
            id: ASIGNACION_A1,
            materia: 'Matemáticas',
            color_hex: '#16a34a',
            grupo_id: GRUPO_A,
            grupo: catalogos.grupos[0],
          },
        },
      ];

      const observacionesRows: ObservacionAuditoriaRow[] = [
        {
          id: 'obs-1',
          docente_id: DOCENTE_ID,
          asignacion_id: ASIGNACION_A1,
          estudiante_id: ESTUDIANTE_1,
          fecha: '2026-12-06',
          categoria: 'ACADEMICO',
          nota_rapida: 'Buen análisis en fracciones',
          detalle_formal: 'Participó en clase.',
          revisada_en_pc: true,
          anulada: false,
          motivo_anulacion: null,
          created_at: '2026-12-06T13:00:00.000Z',
          estudiante: {
            id: ESTUDIANTE_1,
            numero_lista: 1,
            nombre_completo: 'Sofía Martínez',
            grupo_id: GRUPO_A,
          },
          carga: {
            id: ASIGNACION_A1,
            materia: 'Matemáticas',
            color_hex: '#16a34a',
            grupo_id: GRUPO_A,
            grupo: catalogos.grupos[0],
          },
        },
      ];

      const planeacionesRows: PlaneacionAuditoriaRow[] = [
        {
          id: PLAN_ID,
          docente_id: DOCENTE_ID,
          asignacion_id: ASIGNACION_A1,
          fecha_clase: '2026-12-06',
          tema: 'Fracciones equivalentes',
          objetivo_pedagogico: 'Comparar mitades y cuartos.',
          justificacion_ia: null,
          recursos_urls: [
            { titulo: 'Video', url: 'https://aulaclara.edu.co/v1' },
            'https://aulaclara.edu.co/guia',
            {
              tipo: 'storage',
              bucket: 'guias',
              path: storagePath,
              nombre: 'guia.pdf',
              mimeType: 'application/pdf',
              tamanoBytes: 2048,
            },
            { titulo: 'Malicioso', url: 'javascript:alert(1)' },
          ],
          ejecutada: true,
          created_at: '2026-12-05T10:00:00.000Z',
          carga: {
            id: ASIGNACION_A1,
            materia: 'Matemáticas',
            color_hex: '#16a34a',
            grupo_id: GRUPO_A,
            grupo: catalogos.grupos[0],
          },
        },
      ];

      const gruposChain = createSelectChain({ data: catalogos.grupos, error: null });
      const cargasChain = createSelectChain({ data: catalogos.cargas, error: null });
      const estudiantesChain = createSelectChain({
        data: catalogos.estudiantes,
        error: null,
      });
      const asistenciasChain = createSelectChain({
        data: asistenciasRows,
        error: null,
      });
      const observacionesChain = createSelectChain({
        data: observacionesRows,
        error: null,
      });
      const planeacionesChain = createSelectChain({
        data: planeacionesRows,
        error: null,
      });

      const fromMock = vi.fn((table: string) => {
        switch (table) {
          case 'grupos':
            return { select: gruposChain.select };
          case 'carga_academica':
            return { select: cargasChain.select };
          case 'estudiantes':
            return { select: estudiantesChain.select };
          case 'asistencias':
            return { select: asistenciasChain.select };
          case 'observaciones':
            return { select: observacionesChain.select };
          case 'planeaciones':
            return { select: planeacionesChain.select };
          default:
            throw new Error(`Tabla inesperada: ${table}`);
        }
      });

      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const service = createAuditoriaService(client);
      const reporte = await service.consultarReporteAuditoria({
        fechaInicio: '2026-12-01',
        fechaFin: '2026-12-07',
        grupoId: GRUPO_A,
        incluirAnuladas: false,
      });

      expect(getUserMock).toHaveBeenCalledTimes(1);
      expect(gruposChain.eq).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(cargasChain.eq).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(estudiantesChain.eq).toHaveBeenCalledWith('docente_id', DOCENTE_ID);

      expect(asistenciasChain.eq).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(observacionesChain.eq).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(planeacionesChain.eq).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );

      expect(observacionesChain.eq).toHaveBeenCalledWith('anulada', false);
      expect(asistenciasChain.in).toHaveBeenCalledWith('asignacion_id', [
        ASIGNACION_A1,
        ASIGNACION_A2,
      ]);
      expect(observacionesChain.in).toHaveBeenCalledWith('asignacion_id', [
        ASIGNACION_A1,
        ASIGNACION_A2,
      ]);
      expect(planeacionesChain.in).toHaveBeenCalledWith('asignacion_id', [
        ASIGNACION_A1,
        ASIGNACION_A2,
      ]);

      expect(reporte.planeaciones[0]?.recursos).toEqual([
        { titulo: 'Video', url: 'https://aulaclara.edu.co/v1' },
        'https://aulaclara.edu.co/guia',
        {
          tipo: 'storage',
          bucket: 'guias',
          path: storagePath,
          nombre: 'guia.pdf',
          mimeType: 'application/pdf',
          tamanoBytes: 2048,
        },
      ]);
      expect(reporte.metricas).toEqual({
        asistencias: { total: 1, presente: 0, ausente: 1, tardanza: 0, excusa: 0 },
        observaciones: {
          total: 1,
          activas: 1,
          pendientesRevisionPc: 0,
          formalizadas: 1,
          anuladas: 0,
        },
        planeaciones: {
          total: 1,
          ejecutadas: 1,
          pendientes: 0,
          porcentajeEjecucion: 100,
        },
      });
    });

    it('omite .eq("anulada", false) cuando incluirAnuladas es true', async () => {
      const catalogos = buildCatalogos();
      const asistenciasChain = createSelectChain({ data: [], error: null });
      const observacionesChain = createSelectChain({ data: [], error: null });
      const planeacionesChain = createSelectChain({ data: [], error: null });

      const client = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn((table: string) => {
          switch (table) {
            case 'grupos':
              return {
                select: createSelectChain({ data: catalogos.grupos, error: null })
                  .select,
              };
            case 'carga_academica':
              return {
                select: createSelectChain({ data: catalogos.cargas, error: null })
                  .select,
              };
            case 'estudiantes':
              return {
                select: createSelectChain({
                  data: catalogos.estudiantes,
                  error: null,
                }).select,
              };
            case 'asistencias':
              return { select: asistenciasChain.select };
            case 'observaciones':
              return { select: observacionesChain.select };
            case 'planeaciones':
              return { select: planeacionesChain.select };
            default:
              throw new Error(`Tabla inesperada: ${table}`);
          }
        }),
      } as unknown as SupabaseClient<Database>;

      const service = createAuditoriaService(client);
      await service.consultarReporteAuditoria({
        fechaInicio: '2026-12-01',
        fechaFin: '2026-12-07',
        incluirAnuladas: true,
      });

      expect(observacionesChain.eq).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(observacionesChain.eq).not.toHaveBeenCalledWith('anulada', false);
    });

    it('rechaza con UNAUTHORIZED sin sesión, NOT_FOUND para entidades ajenas y VALIDATION_ERROR si asignacionId no pertenece al grupoId', async () => {
      const noSessionClient = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: { message: 'Sin sesión' },
          }),
        },
        from: vi.fn(),
      } as unknown as SupabaseClient<Database>;

      await expect(
        createAuditoriaService(noSessionClient).consultarReporteAuditoria({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'UNAUTHORIZED',
      );

      const catalogos = buildCatalogos();
      const makeAuthedClient = () =>
        ({
          auth: {
            getUser: vi.fn().mockResolvedValue({
              data: { user: { id: DOCENTE_ID } },
              error: null,
            }),
          },
          from: vi.fn((table: string) => {
            if (table === 'grupos') {
              return {
                select: createSelectChain({ data: catalogos.grupos, error: null })
                  .select,
              };
            }
            if (table === 'carga_academica') {
              return {
                select: createSelectChain({ data: catalogos.cargas, error: null })
                  .select,
              };
            }
            if (table === 'estudiantes') {
              return {
                select: createSelectChain({
                  data: catalogos.estudiantes,
                  error: null,
                }).select,
              };
            }
            throw new Error(`No debe consultar ${table}`);
          }),
        }) as unknown as SupabaseClient<Database>;

      const service = createAuditoriaService(makeAuthedClient());

      await expect(
        service.consultarReporteAuditoria({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          grupoId: GRUPO_AJENO,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'NOT_FOUND',
      );

      await expect(
        service.consultarReporteAuditoria({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          asignacionId: ASIGNACION_AJENA,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'NOT_FOUND',
      );

      await expect(
        service.consultarReporteAuditoria({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          estudianteId: ESTUDIANTE_AJENO,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'NOT_FOUND',
      );

      await expect(
        service.consultarReporteAuditoria({
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          grupoId: GRUPO_A,
          asignacionId: ASIGNACION_B1,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'VALIDATION_ERROR',
      );
    });

    it('obtenerCatalogosAuditoria exige sesión y filtra por docente_id; grupoId sin cargas no consulta tablas de rango', async () => {
      const grupoSinCargas: GrupoAuditoriaCatalogo = {
        id: GRUPO_B,
        nombre: '5°B',
        anio_lectivo: 2026,
      };
      const gruposChain = createSelectChain({
        data: [grupoSinCargas],
        error: null,
      });
      const cargasChain = createSelectChain({ data: [], error: null });
      const estudiantesChain = createSelectChain({ data: [], error: null });

      const fromMock = vi.fn((table: string) => {
        if (table === 'grupos') return { select: gruposChain.select };
        if (table === 'carga_academica') return { select: cargasChain.select };
        if (table === 'estudiantes') return { select: estudiantesChain.select };
        throw new Error(`No debe consultar ${table} cuando no hay cargas`);
      });

      const service = createAuditoriaService({
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: fromMock,
      } as unknown as SupabaseClient<Database>);

      const catalogos = await service.obtenerCatalogosAuditoria();
      expect(catalogos.grupos).toEqual([grupoSinCargas]);
      expect(gruposChain.eq).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(cargasChain.eq).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(estudiantesChain.eq).toHaveBeenCalledWith('docente_id', DOCENTE_ID);

      const reporteVacio = await service.consultarReporteAuditoria({
        fechaInicio: '2026-12-01',
        fechaFin: '2026-12-07',
        grupoId: GRUPO_B,
      });
      expect(reporteVacio.asistencias).toEqual([]);
      expect(reporteVacio.observaciones).toEqual([]);
      expect(reporteVacio.planeaciones).toEqual([]);
      expect(reporteVacio.metricas.planeaciones.porcentajeEjecucion).toBe(0);
    });
  });
});
