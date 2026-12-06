import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DomainError, isDomainError } from '@/shared/errors/DomainError';
import type { Database, Tables } from '@/shared/supabase/types';
import {
  FiltroBandejaObservacionesSchema,
  RevisarObservacionPcSchema,
} from '@/features/observador/schemas/observacion.schema';
import type { ObservacionBandejaRow } from '@/features/observador/repositories/observador.repository';
import {
  createObservadorService,
  filtrarObservacionesBandeja,
} from '@/features/observador/services/observador.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ASIGNACION_A = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ASIGNACION_B = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ESTUDIANTE_ID = '11111111-1111-4111-8111-111111111111';
const OBS_ID = '55555555-5555-4555-8555-555555555555';

function crearObservacionRow(
  overrides: Partial<Tables<'observaciones'>> = {},
): Tables<'observaciones'> {
  return {
    id: OBS_ID,
    docente_id: DOCENTE_ID,
    asignacion_id: ASIGNACION_A,
    estudiante_id: ESTUDIANTE_ID,
    fecha: '2026-12-06',
    categoria: 'CONVIVENCIA',
    nota_rapida: 'Interrumpió la lectura grupal.',
    detalle_formal: null,
    revisada_en_pc: false,
    anulada: false,
    motivo_anulacion: null,
    created_at: '2026-12-06T14:00:00.000Z',
    ...overrides,
  };
}

function crearObservacionBandejaRow(
  overrides: Partial<ObservacionBandejaRow> = {},
): ObservacionBandejaRow {
  return {
    ...crearObservacionRow(),
    estudiante: {
      id: ESTUDIANTE_ID,
      numero_lista: 4,
      nombre_completo: 'Sofía Martínez',
    },
    carga: {
      id: ASIGNACION_A,
      materia: 'Lenguaje',
      color_hex: '#2563eb',
      activa: true,
      grupo: {
        id: '22222222-2222-4222-8222-222222222222',
        nombre: '4°B',
        anio_lectivo: 2026,
      },
    },
    ...overrides,
  };
}

describe('observador — bandeja PC y revisión formal (S3)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('esquemas Zod de bandeja y revisión PC', () => {
    it('RevisarObservacionPcSchema aplica trim, default revisada_en_pc=true y categoria opcional', () => {
      const parsed = RevisarObservacionPcSchema.safeParse({
        id: OBS_ID,
        detalle_formal:
          '  Se dialogó con la estudiante sobre los acuerdos de convivencia en aula.  ',
      });

      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data).toEqual({
          id: OBS_ID,
          detalle_formal:
            'Se dialogó con la estudiante sobre los acuerdos de convivencia en aula.',
          revisada_en_pc: true,
        });
      }
    });

    it('RevisarObservacionPcSchema rechaza UUID inválido, detalle corto (<10), largo (>2000) o categoría inválida', () => {
      expect(
        RevisarObservacionPcSchema.safeParse({
          id: 'no-uuid',
          detalle_formal: 'Texto formal suficientemente largo.',
        }).success,
      ).toBe(false);

      expect(
        RevisarObservacionPcSchema.safeParse({
          id: OBS_ID,
          detalle_formal: '   Corto   ',
        }).success,
      ).toBe(false);

      expect(
        RevisarObservacionPcSchema.safeParse({
          id: OBS_ID,
          detalle_formal: 'A'.repeat(2001),
        }).success,
      ).toBe(false);

      expect(
        RevisarObservacionPcSchema.safeParse({
          id: OBS_ID,
          detalle_formal: 'Detalle formal válido con más de diez caracteres.',
          categoria: 'DISCIPLINA',
        }).success,
      ).toBe(false);
    });

    it('FiltroBandejaObservacionesSchema aplica solo_pendientes=true por defecto y valida asignacion_id', () => {
      const defaults = FiltroBandejaObservacionesSchema.safeParse({});
      expect(defaults.success).toBe(true);
      if (defaults.success) {
        expect(defaults.data).toEqual({ solo_pendientes: true });
      }

      const conFiltros = FiltroBandejaObservacionesSchema.safeParse({
        asignacion_id: ASIGNACION_A,
        solo_pendientes: false,
      });
      expect(conFiltros.success).toBe(true);

      const uuidInvalido = FiltroBandejaObservacionesSchema.safeParse({
        asignacion_id: 'abc-123',
      });
      expect(uuidInvalido.success).toBe(false);
    });
  });

  describe('filtrarObservacionesBandeja', () => {
    const lista: ObservacionBandejaRow[] = [
      crearObservacionBandejaRow({
        id: 'obs-1',
        asignacion_id: ASIGNACION_A,
        categoria: 'CONVIVENCIA',
        nota_rapida: 'Ayudó a organizar el salón.',
        detalle_formal: null,
        estudiante: {
          id: 'e-1',
          numero_lista: 1,
          nombre_completo: 'Sofía Martínez',
        },
      }),
      crearObservacionBandejaRow({
        id: 'obs-2',
        asignacion_id: ASIGNACION_A,
        categoria: 'TAREA',
        nota_rapida: 'Faltó taller de fracciones.',
        detalle_formal: 'Acuerdo de entrega para el próximo lunes.',
        estudiante: {
          id: 'e-2',
          numero_lista: 2,
          nombre_completo: 'Mateo López',
        },
      }),
      crearObservacionBandejaRow({
        id: 'obs-3',
        asignacion_id: ASIGNACION_B,
        categoria: 'ACADEMICO',
        nota_rapida: 'Excelente análisis de lectura.',
        detalle_formal: 'Se destaca comprensión lectora en clase.',
        estudiante: {
          id: 'e-3',
          numero_lista: 3,
          nombre_completo: 'Lucía Gómez',
        },
      }),
    ];

    it('filtra por asignacionId y categoria', () => {
      const porAsignacion = filtrarObservacionesBandeja(lista, {
        asignacionId: ASIGNACION_A,
        categoria: 'TODAS',
      });
      expect(porAsignacion.map((item) => item.id)).toEqual(['obs-1', 'obs-2']);

      const porCategoria = filtrarObservacionesBandeja(lista, {
        asignacionId: ASIGNACION_A,
        categoria: 'TAREA',
      });
      expect(porCategoria.map((item) => item.id)).toEqual(['obs-2']);
    });

    it('filtra por búsqueda insensible a tildes y mayúsculas en estudiante, nota_rapida y detalle_formal', () => {
      const porEstudiante = filtrarObservacionesBandeja(lista, {
        busqueda: '  sofia  ',
      });
      expect(porEstudiante.map((item) => item.id)).toEqual(['obs-1']);

      const porNota = filtrarObservacionesBandeja(lista, {
        busqueda: 'FRACCIONES',
      });
      expect(porNota.map((item) => item.id)).toEqual(['obs-2']);

      const porDetalleFormal = filtrarObservacionesBandeja(lista, {
        busqueda: 'comprension lectora',
      });
      expect(porDetalleFormal.map((item) => item.id)).toEqual(['obs-3']);
    });
  });

  describe('createObservadorService.obtenerBandejaObservaciones', () => {
    it('verifica auth.getUser(), filtra por .eq("docente_id", docenteId) y retorna observaciones + totalPendientes', async () => {
      const filas = [crearObservacionBandejaRow()];
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      // Query 1: listarBandejaDocente
      const orderCreatedMock = vi.fn().mockResolvedValue({
        data: filas,
        error: null,
      });
      const orderFechaMock = vi.fn().mockReturnValue({
        order: orderCreatedMock,
      });
      const eqRevisadaMock = vi.fn().mockReturnValue({
        order: orderFechaMock,
      });
      const eqAnuladaListaMock = vi.fn().mockReturnValue({
        eq: eqRevisadaMock,
      });
      const eqDocenteListaMock = vi.fn().mockReturnValue({
        eq: eqAnuladaListaMock,
      });

      // Query 2: contarPendientesRevision
      const eqRevisadaCountMock = vi.fn().mockResolvedValue({
        count: 3,
        error: null,
      });
      const eqAnuladaCountMock = vi.fn().mockReturnValue({
        eq: eqRevisadaCountMock,
      });
      const eqDocenteCountMock = vi.fn().mockReturnValue({
        eq: eqAnuladaCountMock,
      });

      const selectMock = vi.fn(
        (_columns: string, options?: { count?: string; head?: boolean }) => {
          if (options?.head) {
            return { eq: eqDocenteCountMock };
          }
          return { eq: eqDocenteListaMock };
        },
      );

      const fromMock = vi.fn(() => ({ select: selectMock }));
      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const service = createObservadorService(client);
      const resultado = await service.obtenerBandejaObservaciones();

      expect(getUserMock).toHaveBeenCalledTimes(1);
      expect(fromMock).toHaveBeenCalledWith('observaciones');
      expect(eqDocenteListaMock).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(eqAnuladaListaMock).toHaveBeenCalledWith('anulada', false);
      expect(eqRevisadaMock).toHaveBeenCalledWith('revisada_en_pc', false);
      expect(eqDocenteCountMock).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(eqAnuladaCountMock).toHaveBeenCalledWith('anulada', false);
      expect(eqRevisadaCountMock).toHaveBeenCalledWith(
        'revisada_en_pc',
        false,
      );
      expect(resultado).toEqual({
        observaciones: filas,
        totalPendientes: 3,
      });
    });

    it('lanza DomainError UNAUTHORIZED cuando no hay sesión activa', async () => {
      const fromMock = vi.fn();
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: null },
        error: null,
      });
      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const service = createObservadorService(client);

      await expect(service.obtenerBandejaObservaciones()).rejects.toSatisfy(
        (err: unknown) => isDomainError(err) && err.code === 'UNAUTHORIZED',
      );
      expect(fromMock).not.toHaveBeenCalled();
    });

    it('propaga error si falla la lectura de la bandeja en el repositorio', async () => {
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      const orderCreatedMock = vi.fn().mockResolvedValue({
        data: null,
        error: new Error('Error de lectura Supabase'),
      });
      const orderFechaMock = vi.fn().mockReturnValue({
        order: orderCreatedMock,
      });
      const eqRevisadaMock = vi.fn().mockReturnValue({
        order: orderFechaMock,
      });
      const eqAnuladaListaMock = vi.fn().mockReturnValue({
        eq: eqRevisadaMock,
      });
      const eqDocenteListaMock = vi.fn().mockReturnValue({
        eq: eqAnuladaListaMock,
      });

      const eqRevisadaCountMock = vi.fn().mockResolvedValue({
        count: 0,
        error: null,
      });
      const eqAnuladaCountMock = vi.fn().mockReturnValue({
        eq: eqRevisadaCountMock,
      });
      const eqDocenteCountMock = vi.fn().mockReturnValue({
        eq: eqAnuladaCountMock,
      });

      const selectMock = vi.fn(
        (_columns: string, options?: { count?: string; head?: boolean }) => {
          if (options?.head) {
            return { eq: eqDocenteCountMock };
          }
          return { eq: eqDocenteListaMock };
        },
      );

      const client = {
        auth: { getUser: getUserMock },
        from: vi.fn(() => ({ select: selectMock })),
      } as unknown as SupabaseClient<Database>;

      const service = createObservadorService(client);

      await expect(service.obtenerBandejaObservaciones()).rejects.toThrow(
        'Error de lectura Supabase',
      );
    });
  });

  describe('createObservadorService.revisarObservacionEnPc', () => {
    function crearMockRevision(existente: Tables<'observaciones'> | null) {
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      // findById: select('*').eq('id', id).eq('docente_id', docenteId).maybeSingle()
      const maybeSingleMock = vi.fn().mockResolvedValue({
        data: existente,
        error: null,
      });
      const findEqDocenteMock = vi.fn().mockReturnValue({
        maybeSingle: maybeSingleMock,
      });
      const findEqIdMock = vi.fn().mockReturnValue({
        eq: findEqDocenteMock,
      });
      const selectMock = vi.fn().mockReturnValue({
        eq: findEqIdMock,
      });

      // actualizarRevisionPc: update(...).eq('id', id).eq('docente_id', docenteId).eq('anulada', false).select().single()
      const actualizada = crearObservacionRow({
        detalle_formal:
          'Se conversó con el acudiente y se registró compromiso pedagógico.',
        revisada_en_pc: true,
        categoria: 'ACADEMICO',
      });
      const updateSingleMock = vi.fn().mockResolvedValue({
        data: actualizada,
        error: null,
      });
      const updateSelectMock = vi.fn().mockReturnValue({
        single: updateSingleMock,
      });
      const updateEqAnuladaMock = vi.fn().mockReturnValue({
        select: updateSelectMock,
      });
      const updateEqDocenteMock = vi.fn().mockReturnValue({
        eq: updateEqAnuladaMock,
      });
      const updateEqIdMock = vi.fn().mockReturnValue({
        eq: updateEqDocenteMock,
      });
      const updateMock = vi.fn().mockReturnValue({
        eq: updateEqIdMock,
      });

      const fromMock = vi.fn(() => ({
        select: selectMock,
        update: updateMock,
      }));

      const client = {
        auth: { getUser: getUserMock },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      return {
        client,
        actualizada,
        spies: {
          getUserMock,
          fromMock,
          findEqIdMock,
          findEqDocenteMock,
          updateMock,
          updateEqIdMock,
          updateEqDocenteMock,
          updateEqAnuladaMock,
        },
      };
    }

    it('lanza DomainError VALIDATION_ERROR si la entrada no pasa Zod sin consultar Supabase', async () => {
      const { client, spies } = crearMockRevision(crearObservacionRow());
      const service = createObservadorService(client);

      await expect(
        service.revisarObservacionEnPc({
          id: OBS_ID,
          detalle_formal: 'Muy corto',
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'VALIDATION_ERROR',
      );

      expect(spies.getUserMock).not.toHaveBeenCalled();
      expect(spies.fromMock).not.toHaveBeenCalled();
    });

    it('bloquea la revisión con DomainError DOMAIN_RULE cuando la observación está anulada', async () => {
      const { client, spies } = crearMockRevision(
        crearObservacionRow({
          anulada: true,
          motivo_anulacion: 'Duplicada en aula',
        }),
      );
      const service = createObservadorService(client);

      await expect(
        service.revisarObservacionEnPc({
          id: OBS_ID,
          detalle_formal: 'Intento de formalizar observación ya anulada.',
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError &&
          err.code === 'DOMAIN_RULE' &&
          err.message === 'No se puede revisar una observación anulada.',
      );

      expect(spies.findEqIdMock).toHaveBeenCalledWith('id', OBS_ID);
      expect(spies.findEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(spies.updateMock).not.toHaveBeenCalled();
    });

    it('lanza DomainError NOT_FOUND cuando la observación no existe o pertenece a otro docente', async () => {
      const { client, spies } = crearMockRevision(null);
      const service = createObservadorService(client);

      await expect(
        service.revisarObservacionEnPc({
          id: OBS_ID,
          detalle_formal: 'Detalle formal válido de prueba.',
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'NOT_FOUND',
      );

      expect(spies.findEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(spies.updateMock).not.toHaveBeenCalled();
    });

    it('verifica propiedad con docente_id y actualiza detalle_formal, revisada_en_pc y categoria', async () => {
      const { client, actualizada, spies } = crearMockRevision(
        crearObservacionRow(),
      );
      const service = createObservadorService(client);

      const resultado = await service.revisarObservacionEnPc({
        id: OBS_ID,
        detalle_formal:
          '  Se conversó con el acudiente y se registró compromiso pedagógico.  ',
        revisada_en_pc: true,
        categoria: 'ACADEMICO',
      });

      expect(resultado).toEqual(actualizada);
      expect(spies.findEqIdMock).toHaveBeenCalledWith('id', OBS_ID);
      expect(spies.findEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(spies.updateMock).toHaveBeenCalledWith({
        detalle_formal:
          'Se conversó con el acudiente y se registró compromiso pedagógico.',
        revisada_en_pc: true,
        categoria: 'ACADEMICO',
      });
      expect(spies.updateEqIdMock).toHaveBeenCalledWith('id', OBS_ID);
      expect(spies.updateEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(spies.updateEqAnuladaMock).toHaveBeenCalledWith('anulada', false);
    });
  });
});
