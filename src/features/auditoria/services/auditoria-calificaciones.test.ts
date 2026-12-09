import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Tables } from '@/shared/supabase/types';
import type {
  AuditoriaCargaJoin,
  AuditoriaEstudianteJoin,
  CargaAuditoriaCatalogo,
  EstudianteAuditoriaCatalogo,
  GrupoAuditoriaCatalogo,
} from '@/features/auditoria/repositories/auditoria.repository';
import { TipoExportacionCsvSchema } from '@/features/auditoria/schemas/auditoria.schema';
import {
  calcularMetricasCalificacionesAuditoria,
  createAuditoriaService,
  filtrarCalificacionesAuditoriaPorTexto,
  type CalificacionFiltrable,
} from '@/features/auditoria/services/auditoria.service';
import {
  UTF8_BOM,
  construirNombreArchivoCsv,
  generarCsvCalificaciones,
  generarCsvConsolidado,
  type ReporteAuditoriaCsv,
} from '@/features/auditoria/services/csvExport';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const GRUPO_A = '11111111-1111-4111-8111-111111111111';
const ASIGNACION_A1 = '44444444-4444-4444-8444-444444444444';
const ESTUDIANTE_1 = '88888888-8888-4888-8888-888888888888';
const ESTUDIANTE_2 = '99999999-9999-4999-8999-999999999999';
const ACTIVIDAD_1 = 'abababab-abab-4bab-8bab-abababababab';
const ACTIVIDAD_2 = 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd';

type QueryError = {
  code?: string;
  message: string;
};

type QueryResult<T> = {
  data: T | null;
  error: QueryError | null;
};

type OrderChainRecorder = {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  gte: ReturnType<typeof vi.fn>;
  lte: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
};

type MaybeSingleChainRecorder = {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  maybeSingle: ReturnType<typeof vi.fn>;
};

type AwaitableChainRecorder<T> = PromiseLike<QueryResult<T>> & {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
};

function createOrderSelectChain<T>(
  result: QueryResult<T>,
  expectedOrderCalls = 2,
): OrderChainRecorder {
  let orderCalls = 0;
  const chain: OrderChainRecorder = {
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
    if (orderCalls >= expectedOrderCalls) {
      return Promise.resolve(result);
    }
    return chain;
  });

  return chain;
}

function createMaybeSingleChain<T>(
  result: QueryResult<T>,
): MaybeSingleChainRecorder {
  const chain: MaybeSingleChainRecorder = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn(),
  };

  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.maybeSingle.mockResolvedValue(result);

  return chain;
}

function createAwaitableChain<T>(
  result: QueryResult<T>,
): AwaitableChainRecorder<T> {
  const chain: AwaitableChainRecorder<T> = {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    then(onFulfilled, onRejected) {
      return Promise.resolve(result).then(onFulfilled, onRejected);
    },
  };

  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.in.mockReturnValue(chain);

  return chain;
}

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

  return {
    grupos: [grupoA],
    cargas: [
      {
        id: ASIGNACION_A1,
        grupo_id: GRUPO_A,
        materia: 'Matemáticas',
        color_hex: '#16a34a',
        activa: true,
        grupo: grupoA,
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
      {
        id: ESTUDIANTE_2,
        grupo_id: GRUPO_A,
        numero_lista: 2,
        nombre_completo: 'Mateo Díaz',
        activo: true,
      },
    ],
  };
}

describe('auditoria-calificaciones — integración calificaciones en auditoría y CSV (S6.1)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('TipoExportacionCsvSchema y construirNombreArchivoCsv', () => {
    it('acepta CALIFICACIONES y genera el nombre de archivo esperado', () => {
      expect(TipoExportacionCsvSchema.safeParse('CALIFICACIONES')).toEqual({
        success: true,
        data: 'CALIFICACIONES',
      });

      expect(
        construirNombreArchivoCsv('CALIFICACIONES', '2026-12-01', '2026-12-07'),
      ).toBe('aulaclara-calificaciones-2026-12-01_a_2026-12-07.csv');
    });
  });

  describe('generarCsvCalificaciones', () => {
    it('incluye BOM UTF-8, las 10 columnas exactas, nota a 1 decimal, estado y protección RFC 4180 + anti CSV-Injection', () => {
      const csv = generarCsvCalificaciones([
        {
          nota: 4,
          nota_aprobatoria: 3.5,
          actividad: {
            fecha: '2026-12-04',
            periodo: 1,
            nombre: '=SUM(A1:A2)',
            porcentaje: 25,
          },
          estudiante: {
            numero_lista: 1,
            nombre_completo: 'Martínez, "Sofía"',
          },
          carga: {
            materia: '+cmd',
            grupo: { nombre: '4°A' },
          },
        },
        {
          nota: 2.9,
          nota_aprobatoria: 3.0,
          actividad: {
            fecha: '2026-12-05',
            periodo: 2,
            nombre: '@HYPERLINK("https://evil.test","clic")',
            porcentaje: 30,
          },
          estudiante: {
            numero_lista: 2,
            nombre_completo: '-1',
          },
          carga: {
            materia: 'Lenguaje',
            grupo: { nombre: '4°A' },
          },
        },
      ]);

      expect(csv.startsWith(UTF8_BOM)).toBe(true);
      expect(csv.charCodeAt(0)).toBe(0xfeff);

      const lineas = csv.slice(1).split('\r\n');
      expect(lineas[0]).toBe(
        'Fecha actividad,Periodo,Grupo,Materia,Actividad,Porcentaje,N° Lista,Estudiante,Nota,Estado',
      );
      expect(lineas[0].split(',')).toHaveLength(10);

      expect(lineas[1]).toBe(
        '2026-12-04,P1,4°A,\'+cmd,\'=SUM(A1:A2),25%,1,"Martínez, ""Sofía""",4.0,Aprobado',
      );
      expect(lineas[2]).toBe(
        '2026-12-05,P2,4°A,Lenguaje,"\'@HYPERLINK(""https://evil.test"",""clic"")",30%,2,\'-1,2.9,En riesgo',
      );
    });
  });

  describe('generarCsvConsolidado con calificaciones', () => {
    it('incluye sección RESUMEN CALIFICACIONES y filas CALIFICACION cuando se proveen calificaciones y metricasCalificaciones', () => {
      const reporte: ReporteAuditoriaCsv = {
        filtros: { fechaInicio: '2026-12-01', fechaFin: '2026-12-07' },
        metricas: {
          asistencias: {
            total: 0,
            presente: 0,
            ausente: 0,
            tardanza: 0,
            excusa: 0,
          },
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
        },
        asistencias: [],
        observaciones: [],
        planeaciones: [],
        metricasCalificaciones: {
          total: 2,
          aprobadas: 1,
          enRiesgo: 1,
          promedioGeneral: 3.5,
        },
        calificaciones: [
          {
            nota: 4.2,
            estado_desempeno: 'Aprobado',
            actividad: {
              fecha: '2026-12-05',
              periodo: 1,
              nombre: 'Quiz fracciones',
              porcentaje: 20,
            },
            estudiante: { numero_lista: 1, nombre_completo: 'Sofía Martínez' },
            carga: { materia: 'Matemáticas', grupo: { nombre: '4°A' } },
          },
          {
            nota: 2.8,
            estado_desempeno: 'En riesgo',
            actividad: {
              fecha: '2026-12-06',
              periodo: 2,
              nombre: 'Taller geometría',
              porcentaje: 30,
            },
            estudiante: { numero_lista: 2, nombre_completo: 'Mateo Díaz' },
            carga: { materia: 'Matemáticas', grupo: { nombre: '4°A' } },
          },
        ],
      };

      const csv = generarCsvConsolidado(reporte);
      expect(csv.startsWith(UTF8_BOM)).toBe(true);

      const lineas = csv.slice(1).split('\r\n');
      expect(lineas[4]).toBe(
        'RESUMEN,2026-12-01 a 2026-12-07,,,,CALIFICACIONES,Total: 2 (Promedio: 3.5),Aprobadas: 1 | En riesgo: 1',
      );
      expect(lineas[5]).toBe(
        'CALIFICACION,2026-12-05,4°A,Matemáticas,1. Sofía Martínez,Aprobado,Quiz fracciones,Nota: 4.2 | Periodo: P1 | Peso: 20%',
      );
      expect(lineas[6]).toBe(
        'CALIFICACION,2026-12-06,4°A,Matemáticas,2. Mateo Díaz,En riesgo,Taller geometría,Nota: 2.8 | Periodo: P2 | Peso: 30%',
      );
    });
  });

  describe('calcularMetricasCalificacionesAuditoria y filtrarCalificacionesAuditoriaPorTexto', () => {
    it('calcula promedioGeneral null para lista vacía y conteos/promedio redondeado para casos mixtos', () => {
      expect(calcularMetricasCalificacionesAuditoria([])).toEqual({
        total: 0,
        aprobadas: 0,
        enRiesgo: 0,
        promedioGeneral: null,
      });

      expect(
        calcularMetricasCalificacionesAuditoria([
          { nota: 4.5, estado_desempeno: 'Aprobado' },
          { nota: 3.0, estado_desempeno: 'Aprobado' },
          { nota: 2.6, estado_desempeno: 'En riesgo' },
        ]),
      ).toEqual({
        total: 3,
        aprobadas: 2,
        enRiesgo: 1,
        // (4.5 + 3.0 + 2.6) / 3 = 10.1 / 3 = 3.366... -> 3.4
        promedioGeneral: 3.4,
      });
    });

    it('filtra sin distinguir tildes ni mayúsculas por estudiante, actividad, periodo y estado', () => {
      const registros: CalificacionFiltrable[] = [
        {
          nota: 4.3,
          estado_desempeno: 'Aprobado',
          actividad: { nombre: 'Evaluación diagnóstica', periodo: 1 },
          estudiante: { nombre_completo: 'Sofía Núñez' },
          carga: { materia: 'Matemáticas', grupo: { nombre: '4°A' } },
        },
        {
          nota: 2.5,
          estado_desempeno: 'En riesgo',
          actividad: { nombre: 'Taller de lectura', periodo: 2 },
          estudiante: { nombre_completo: 'Mateo Díaz' },
          carga: { materia: 'Lenguaje', grupo: { nombre: '5°B' } },
        },
      ];

      expect(filtrarCalificacionesAuditoriaPorTexto(registros, '  SOFIA NUNEZ ')).toHaveLength(1);
      expect(filtrarCalificacionesAuditoriaPorTexto(registros, 'DIAGNOSTICA')[0]?.actividad?.nombre).toBe(
        'Evaluación diagnóstica',
      );
      expect(filtrarCalificacionesAuditoriaPorTexto(registros, 'P2')[0]?.estudiante?.nombre_completo).toBe(
        'Mateo Díaz',
      );
      expect(filtrarCalificacionesAuditoriaPorTexto(registros, 'en riesgo')[0]?.estado_desempeno).toBe(
        'En riesgo',
      );
      expect(filtrarCalificacionesAuditoriaPorTexto(registros, '   ')).toHaveLength(2);
    });
  });

  describe('createAuditoriaService con incluirCalificaciones: true', () => {
    it('verifica sesión y docente_id en tablas S6, calcula estado_desempeno con nota_aprobatoria personalizada y filtra por texto', async () => {
      const catalogos = buildCatalogos();
      const cargaJoin: AuditoriaCargaJoin = {
        id: ASIGNACION_A1,
        materia: 'Matemáticas',
        color_hex: '#16a34a',
        grupo_id: GRUPO_A,
        grupo: catalogos.grupos[0],
      };

      const configChain = createMaybeSingleChain({
        data: { nota_aprobatoria: 3.5 },
        error: null,
      });

      const actividadesRaw: Array<{
        id: string;
        asignacion_id: string;
        periodo: number;
        nombre: string;
        porcentaje: number;
        fecha: string;
        carga: AuditoriaCargaJoin | null;
      }> = [
        {
          id: ACTIVIDAD_1,
          asignacion_id: ASIGNACION_A1,
          periodo: 1,
          nombre: 'Evaluación de fracciones',
          porcentaje: 40,
          fecha: '2026-12-06',
          carga: cargaJoin,
        },
        {
          id: ACTIVIDAD_2,
          asignacion_id: ASIGNACION_A1,
          periodo: 2,
          nombre: 'Taller de geometría',
          porcentaje: 30,
          fecha: '2026-12-05',
          carga: cargaJoin,
        },
      ];
      const actividadesChain = createOrderSelectChain({
        data: actividadesRaw,
        error: null,
      });

      const calificacionesRaw: Array<
        Tables<'calificaciones'> & { estudiante: AuditoriaEstudianteJoin | null }
      > = [
        {
          id: 'cal-1',
          docente_id: DOCENTE_ID,
          actividad_id: ACTIVIDAD_1,
          estudiante_id: ESTUDIANTE_1,
          nota: 3.5,
          updated_at: '2026-12-06T12:00:00.000Z',
          estudiante: {
            id: ESTUDIANTE_1,
            numero_lista: 1,
            nombre_completo: 'Sofía Martínez',
            grupo_id: GRUPO_A,
          },
        },
        {
          id: 'cal-2',
          docente_id: DOCENTE_ID,
          actividad_id: ACTIVIDAD_1,
          estudiante_id: ESTUDIANTE_2,
          nota: 3.4,
          updated_at: '2026-12-06T12:05:00.000Z',
          estudiante: {
            id: ESTUDIANTE_2,
            numero_lista: 2,
            nombre_completo: 'Mateo Díaz',
            grupo_id: GRUPO_A,
          },
        },
        {
          id: 'cal-3',
          docente_id: DOCENTE_ID,
          actividad_id: ACTIVIDAD_2,
          estudiante_id: ESTUDIANTE_2,
          nota: 4.6,
          updated_at: '2026-12-05T15:00:00.000Z',
          estudiante: {
            id: ESTUDIANTE_2,
            numero_lista: 2,
            nombre_completo: 'Mateo Díaz',
            grupo_id: GRUPO_A,
          },
        },
      ];
      const calificacionesChain = createAwaitableChain({
        data: calificacionesRaw,
        error: null,
      });

      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      const client = {
        auth: { getUser: getUserMock },
        from: vi.fn((table: string) => {
          switch (table) {
            case 'grupos':
              return {
                select: createOrderSelectChain({
                  data: catalogos.grupos,
                  error: null,
                }).select,
              };
            case 'carga_academica':
              return {
                select: createOrderSelectChain({
                  data: catalogos.cargas,
                  error: null,
                }).select,
              };
            case 'estudiantes':
              return {
                select: createOrderSelectChain({
                  data: catalogos.estudiantes,
                  error: null,
                }).select,
              };
            case 'asistencias':
              return {
                select: createOrderSelectChain({ data: [], error: null }).select,
              };
            case 'observaciones':
              return {
                select: createOrderSelectChain({ data: [], error: null }).select,
              };
            case 'planeaciones':
              return {
                select: createOrderSelectChain({ data: [], error: null }).select,
              };
            case 'configuracion_academica':
              return { select: configChain.select };
            case 'actividades_evaluativas':
              return { select: actividadesChain.select };
            case 'calificaciones':
              return { select: calificacionesChain.select };
            default:
              throw new Error(`Tabla inesperada: ${table}`);
          }
        }),
      } as unknown as SupabaseClient<Database>;

      const service = createAuditoriaService(client);
      const reporteCompleto = await service.consultarReporteAuditoria(
        {
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          grupoId: GRUPO_A,
        },
        { incluirCalificaciones: true },
      );

      expect(getUserMock).toHaveBeenCalledTimes(1);
      expect(configChain.eq).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(actividadesChain.eq).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(calificacionesChain.eq).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );

      expect(reporteCompleto.calificacionesDisponibles).toBe(true);
      expect(reporteCompleto.notaAprobatoria).toBe(3.5);
      expect(reporteCompleto.calificaciones).toHaveLength(3);
      expect(
        reporteCompleto.calificaciones?.map((item) => ({
          id: item.id,
          nota: item.nota,
          estado_desempeno: item.estado_desempeno,
        })),
      ).toEqual([
        { id: 'cal-1', nota: 3.5, estado_desempeno: 'Aprobado' },
        { id: 'cal-2', nota: 3.4, estado_desempeno: 'En riesgo' },
        { id: 'cal-3', nota: 4.6, estado_desempeno: 'Aprobado' },
      ]);
      expect(reporteCompleto.metricasCalificaciones).toEqual({
        total: 3,
        aprobadas: 2,
        enRiesgo: 1,
        promedioGeneral: 3.8,
      });

      const reporteFiltrado = await service.consultarReporteAuditoria(
        {
          fechaInicio: '2026-12-01',
          fechaFin: '2026-12-07',
          busqueda: '  geometria ',
        },
        { incluirCalificaciones: true },
      );

      expect(reporteFiltrado.calificaciones).toHaveLength(1);
      expect(reporteFiltrado.calificaciones?.[0]?.id).toBe('cal-3');
      expect(reporteFiltrado.metricasCalificaciones).toEqual({
        total: 1,
        aprobadas: 1,
        enRiesgo: 0,
        promedioGeneral: 4.6,
      });
    });

    it('retorna calificacionesDisponibles: false y calificaciones: [] sin lanzar error cuando falta migración S6 (42P01 / PGRST205)', async () => {
      const catalogos = buildCatalogos();

      const crearClienteConError = (
        tablaFaltante:
          | 'configuracion_academica'
          | 'actividades_evaluativas'
          | 'calificaciones',
        error: QueryError,
      ): SupabaseClient<Database> => {
        const configChain = createMaybeSingleChain(
          tablaFaltante === 'configuracion_academica'
            ? { data: null, error }
            : { data: { nota_aprobatoria: 3.0 }, error: null },
        );
        const actividadesChain = createOrderSelectChain(
          tablaFaltante === 'actividades_evaluativas'
            ? { data: null, error }
            : {
                data: [
                  {
                    id: ACTIVIDAD_1,
                    asignacion_id: ASIGNACION_A1,
                    periodo: 1,
                    nombre: 'Quiz',
                    porcentaje: 20,
                    fecha: '2026-12-06',
                    carga: null,
                  },
                ],
                error: null,
              },
        );
        const calificacionesChain = createAwaitableChain(
          tablaFaltante === 'calificaciones'
            ? { data: null, error }
            : { data: [], error: null },
        );

        return {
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
                  select: createOrderSelectChain({
                    data: catalogos.grupos,
                    error: null,
                  }).select,
                };
              case 'carga_academica':
                return {
                  select: createOrderSelectChain({
                    data: catalogos.cargas,
                    error: null,
                  }).select,
                };
              case 'estudiantes':
                return {
                  select: createOrderSelectChain({
                    data: catalogos.estudiantes,
                    error: null,
                  }).select,
                };
              case 'asistencias':
                return {
                  select: createOrderSelectChain({ data: [], error: null })
                    .select,
                };
              case 'observaciones':
                return {
                  select: createOrderSelectChain({ data: [], error: null })
                    .select,
                };
              case 'planeaciones':
                return {
                  select: createOrderSelectChain({ data: [], error: null })
                    .select,
                };
              case 'configuracion_academica':
                return { select: configChain.select };
              case 'actividades_evaluativas':
                return { select: actividadesChain.select };
              case 'calificaciones':
                return { select: calificacionesChain.select };
              default:
                throw new Error(`Tabla inesperada: ${table}`);
            }
          }),
        } as unknown as SupabaseClient<Database>;
      };

      const reporte42p01 = await createAuditoriaService(
        crearClienteConError('configuracion_academica', {
          code: '42P01',
          message: 'relation "configuracion_academica" does not exist',
        }),
      ).consultarReporteAuditoria(
        { fechaInicio: '2026-12-01', fechaFin: '2026-12-07' },
        { incluirCalificaciones: true },
      );

      expect(reporte42p01.calificacionesDisponibles).toBe(false);
      expect(reporte42p01.calificaciones).toEqual([]);
      expect(reporte42p01.metricasCalificaciones).toEqual({
        total: 0,
        aprobadas: 0,
        enRiesgo: 0,
        promedioGeneral: null,
      });

      const reportePgrst205 = await createAuditoriaService(
        crearClienteConError('actividades_evaluativas', {
          code: 'PGRST205',
          message:
            "Could not find the table 'public.actividades_evaluativas' in the schema cache",
        }),
      ).consultarReporteAuditoria(
        { fechaInicio: '2026-12-01', fechaFin: '2026-12-07' },
        { incluirCalificaciones: true },
      );

      expect(reportePgrst205.calificacionesDisponibles).toBe(false);
      expect(reportePgrst205.calificaciones).toEqual([]);

      const reporteCalifPgrst205 = await createAuditoriaService(
        crearClienteConError('calificaciones', {
          code: 'PGRST205',
          message:
            "Could not find the table 'public.calificaciones' in the schema cache",
        }),
      ).consultarReporteAuditoria(
        { fechaInicio: '2026-12-01', fechaFin: '2026-12-07' },
        { incluirCalificaciones: true },
      );

      expect(reporteCalifPgrst205.calificacionesDisponibles).toBe(false);
      expect(reporteCalifPgrst205.calificaciones).toEqual([]);
    });
  });
});
