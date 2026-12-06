import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { OfflineQueue } from '@/shared/supabase/offlineQueue';
import type { Database, Tables } from '@/shared/supabase/types';
import {
  GuardarPaseListaSchema,
  RegistroAsistenciaSchema,
} from '@/features/asistencia/schemas/asistencia.schema';
import {
  construirListaAsistenciaAula,
  createAsistenciaService,
  encolarAsistenciaOffline,
  particionarRegistrosAsistencia,
} from '@/features/asistencia/services/asistencia.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ASIGNACION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const GRUPO_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const EST_1_ID = '11111111-1111-4111-8111-111111111111';
const EST_2_ID = '22222222-2222-4222-8222-222222222222';
const EST_3_ID = '33333333-3333-4333-8333-333333333333';
const EST_EXTERNO_ID = '99999999-9999-4999-8999-999999999999';

function crearCargaMock(): Tables<'carga_academica'> {
  return {
    id: ASIGNACION_ID,
    docente_id: DOCENTE_ID,
    grupo_id: GRUPO_ID,
    materia: 'Matemáticas',
    color_hex: '#2563EB',
    activa: true,
    created_at: '2026-01-15T10:00:00.000Z',
  };
}

function crearEstudianteMock(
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

function crearAsistenciaRowMock(
  overrides: Partial<Tables<'asistencias'>> = {},
): Tables<'asistencias'> {
  return {
    id: '44444444-4444-4444-8444-444444444444',
    docente_id: DOCENTE_ID,
    asignacion_id: ASIGNACION_ID,
    estudiante_id: EST_1_ID,
    fecha: '2026-12-06',
    estado: 'AUSENTE',
    observacion_excusa: null,
    created_at: '2026-12-06T13:00:00.000Z',
    updated_at: '2026-12-06T13:00:00.000Z',
    ...overrides,
  };
}

function crearSupabaseAsistenciaMock(options?: {
  estudiantes?: Tables<'estudiantes'>[];
  upsertRow?: Tables<'asistencias'>;
  upsertLoteRows?: Tables<'asistencias'>[];
}) {
  const carga = crearCargaMock();
  const estudiantes = options?.estudiantes ?? [
    crearEstudianteMock(EST_1_ID, 1, 'Ana María López'),
    crearEstudianteMock(EST_2_ID, 2, 'Bruno Díaz'),
    crearEstudianteMock(EST_3_ID, 3, 'Camila Torres'),
  ];

  const getUserMock = vi.fn().mockResolvedValue({
    data: { user: { id: DOCENTE_ID } },
    error: null,
  });

  // Mock cadena carga_academica.select('*').eq().eq().maybeSingle()
  const cargaMaybeSingleMock = vi.fn().mockResolvedValue({
    data: carga,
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

  // Mock cadena estudiantes.select('*').eq().eq().order().eq()
  const estEqActivoMock = vi.fn().mockResolvedValue({
    data: estudiantes,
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

  // Mock asistencias.upsert(...)
  const upsertSingleMock = vi.fn().mockResolvedValue({
    data: options?.upsertRow ?? crearAsistenciaRowMock(),
    error: null,
  });
  const upsertSelectMock = vi.fn().mockImplementation(() => {
    if (options?.upsertLoteRows) {
      return Promise.resolve({ data: options.upsertLoteRows, error: null });
    }
    return {
      single: upsertSingleMock,
    };
  });
  const upsertMock = vi.fn().mockReturnValue({
    select: upsertSelectMock,
  });

  // Mock asistencias.delete() para individual y lote
  const deleteEqFechaIndividualMock = vi.fn().mockResolvedValue({ error: null });
  const deleteEqDocenteIndividualMock = vi.fn().mockReturnValue({
    eq: deleteEqFechaIndividualMock,
  });
  const deleteEqEstudianteMock = vi.fn().mockReturnValue({
    eq: deleteEqDocenteIndividualMock,
  });

  const deleteInMock = vi.fn().mockResolvedValue({ error: null });
  const deleteEqFechaLoteMock = vi.fn().mockReturnValue({
    in: deleteInMock,
  });
  const deleteEqDocenteLoteMock = vi.fn().mockReturnValue({
    eq: deleteEqFechaLoteMock,
  });

  const deleteEqAsignacionMock = vi.fn().mockReturnValue({
    eq: (col: string, val: string) => {
      if (col === 'estudiante_id') {
        return deleteEqEstudianteMock(col, val);
      }
      return deleteEqDocenteLoteMock(col, val);
    },
  });
  const deleteMock = vi.fn().mockReturnValue({
    eq: deleteEqAsignacionMock,
  });

  const fromMock = vi.fn((table: string) => {
    if (table === 'carga_academica') {
      return { select: cargaSelectMock };
    }
    if (table === 'estudiantes') {
      return { select: estSelectMock };
    }
    if (table === 'asistencias') {
      return {
        upsert: upsertMock,
        delete: deleteMock,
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
      upsertMock,
      deleteMock,
      deleteEqAsignacionMock,
      deleteEqEstudianteMock,
      deleteEqDocenteIndividualMock,
      deleteEqFechaIndividualMock,
      deleteEqDocenteLoteMock,
      deleteEqFechaLoteMock,
      deleteInMock,
    },
  };
}

describe('asistencia (esquemas, lógica pura, servicio y cola offline)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('RegistroAsistenciaSchema y GuardarPaseListaSchema', () => {
    it('valida RegistroAsistenciaSchema con datos válidos y recorta observacion_excusa', () => {
      const result = RegistroAsistenciaSchema.safeParse({
        asignacion_id: ASIGNACION_ID,
        estudiante_id: EST_1_ID,
        fecha: '2026-12-06',
        estado: 'EXCUSA',
        observacion_excusa: '  Cita médica prioritaria  ',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.observacion_excusa).toBe('Cita médica prioritaria');
      }
    });

    it('rechaza fecha inválida y estado fuera del ENUM en RegistroAsistenciaSchema', () => {
      const badDate = RegistroAsistenciaSchema.safeParse({
        asignacion_id: ASIGNACION_ID,
        estudiante_id: EST_1_ID,
        fecha: '2026-02-30',
        estado: 'AUSENTE',
      });
      const badEstado = RegistroAsistenciaSchema.safeParse({
        asignacion_id: ASIGNACION_ID,
        estudiante_id: EST_1_ID,
        fecha: '2026-12-06',
        estado: 'EVASION',
      });

      expect(badDate.success).toBe(false);
      expect(badEstado.success).toBe(false);
    });

    it('valida GuardarPaseListaSchema con estudiantes únicos y rechaza estudiante_id duplicados', () => {
      const valid = GuardarPaseListaSchema.safeParse({
        asignacion_id: ASIGNACION_ID,
        fecha: '2026-12-06',
        registros: [
          { estudiante_id: EST_1_ID, estado: 'AUSENTE' },
          { estudiante_id: EST_2_ID, estado: 'PRESENTE' },
        ],
      });
      expect(valid.success).toBe(true);

      const duplicated = GuardarPaseListaSchema.safeParse({
        asignacion_id: ASIGNACION_ID,
        fecha: '2026-12-06',
        registros: [
          { estudiante_id: EST_1_ID, estado: 'AUSENTE' },
          { estudiante_id: EST_2_ID, estado: 'TARDANZA' },
          { estudiante_id: EST_1_ID, estado: 'EXCUSA', observacion_excusa: 'Viaje' },
        ],
      });
      expect(duplicated.success).toBe(false);
      if (!duplicated.success) {
        expect(duplicated.error.issues[0]?.path).toEqual([
          'registros',
          2,
          'estudiante_id',
        ]);
      }
    });
  });

  describe('construirListaAsistenciaAula', () => {
    it('ordena por numero_lista, asume PRESENTE por defecto, refleja excepciones y calcula conteos', () => {
      const estudiantes = [
        { id: EST_3_ID, numero_lista: 3, nombre_completo: 'Camila Torres' },
        { id: EST_1_ID, numero_lista: 1, nombre_completo: 'Ana María López' },
        { id: EST_2_ID, numero_lista: 2, nombre_completo: 'Bruno Díaz' },
        { id: EST_EXTERNO_ID, numero_lista: 4, nombre_completo: 'Daniela Ruiz' },
      ];

      const registrosGuardados = [
        { estudiante_id: EST_1_ID, estado: 'AUSENTE' as const, observacion_excusa: null },
        {
          estudiante_id: EST_3_ID,
          estado: 'EXCUSA' as const,
          observacion_excusa: 'Incapacidad médica',
        },
        { estudiante_id: EST_EXTERNO_ID, estado: 'TARDANZA' as const, observacion_excusa: null },
      ];

      const resultado = construirListaAsistenciaAula(
        estudiantes,
        registrosGuardados,
      );

      expect(resultado.estudiantes.map((e) => e.numero_lista)).toEqual([
        1, 2, 3, 4,
      ]);
      expect(resultado.estudiantes[0]).toMatchObject({
        estudiante_id: EST_1_ID,
        estado: 'AUSENTE',
        tieneNovedad: true,
        observacion_excusa: null,
      });
      expect(resultado.estudiantes[1]).toMatchObject({
        estudiante_id: EST_2_ID,
        estado: 'PRESENTE',
        tieneNovedad: false,
        observacion_excusa: null,
      });
      expect(resultado.estudiantes[2]).toMatchObject({
        estudiante_id: EST_3_ID,
        estado: 'EXCUSA',
        tieneNovedad: true,
        observacion_excusa: 'Incapacidad médica',
      });
      expect(resultado.estudiantes[3]).toMatchObject({
        estudiante_id: EST_EXTERNO_ID,
        estado: 'TARDANZA',
        tieneNovedad: true,
        observacion_excusa: null,
      });

      expect(resultado.resumenConteos).toEqual({
        total: 4,
        presentes: 1,
        ausentes: 1,
        tardanzas: 1,
        excusas: 1,
      });
    });
  });

  describe('particionarRegistrosAsistencia', () => {
    it('separa novedades de revertidos a PRESENTE y conserva observacion_excusa solo para EXCUSA', () => {
      const resultado = particionarRegistrosAsistencia([
        {
          estudiante_id: EST_1_ID,
          estado: 'PRESENTE',
          observacion_excusa: 'Debe limpiarse',
        },
        {
          estudiante_id: EST_2_ID,
          estado: 'AUSENTE',
          observacion_excusa: 'No debe guardarse en ausente',
        },
        {
          estudiante_id: EST_3_ID,
          estado: 'EXCUSA',
          observacion_excusa: 'Calamidad doméstica',
        },
      ]);

      expect(resultado.revertidosAPresenteIds).toEqual([EST_1_ID]);
      expect(resultado.excepciones).toEqual([
        {
          estudiante_id: EST_2_ID,
          estado: 'AUSENTE',
          observacion_excusa: null,
        },
        {
          estudiante_id: EST_3_ID,
          estado: 'EXCUSA',
          observacion_excusa: 'Calamidad doméstica',
        },
      ]);
    });
  });

  describe('createAsistenciaService', () => {
    it('registrarAsistenciaEstudiante ejecuta delete encadenando docente_id cuando estado === PRESENTE', async () => {
      const { client, spies } = crearSupabaseAsistenciaMock();
      const service = createAsistenciaService(client);

      const res = await service.registrarAsistenciaEstudiante({
        asignacion_id: ASIGNACION_ID,
        estudiante_id: EST_1_ID,
        fecha: '2026-12-06',
        estado: 'PRESENTE',
      });

      expect(res).toBeNull();
      expect(spies.deleteMock).toHaveBeenCalledTimes(1);
      expect(spies.upsertMock).not.toHaveBeenCalled();
      expect(spies.deleteEqAsignacionMock).toHaveBeenCalledWith(
        'asignacion_id',
        ASIGNACION_ID,
      );
      expect(spies.deleteEqEstudianteMock).toHaveBeenCalledWith(
        'estudiante_id',
        EST_1_ID,
      );
      expect(spies.deleteEqDocenteIndividualMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(spies.deleteEqFechaIndividualMock).toHaveBeenCalledWith(
        'fecha',
        '2026-12-06',
      );
    });

    it('registrarAsistenciaEstudiante ejecuta upsert con onConflict e inyecta docente_id cuando es AUSENTE o EXCUSA', async () => {
      const expectedRow = crearAsistenciaRowMock({
        estudiante_id: EST_2_ID,
        estado: 'EXCUSA',
        observacion_excusa: 'Permiso escolar',
      });
      const { client, spies } = crearSupabaseAsistenciaMock({
        upsertRow: expectedRow,
      });
      const service = createAsistenciaService(client);

      const res = await service.registrarAsistenciaEstudiante({
        asignacion_id: ASIGNACION_ID,
        estudiante_id: EST_2_ID,
        fecha: '2026-12-06',
        estado: 'EXCUSA',
        observacion_excusa: '  Permiso escolar  ',
      });

      expect(res).toEqual(expectedRow);
      expect(spies.deleteMock).not.toHaveBeenCalled();
      expect(spies.upsertMock).toHaveBeenCalledTimes(1);
      expect(spies.upsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          docente_id: DOCENTE_ID,
          asignacion_id: ASIGNACION_ID,
          estudiante_id: EST_2_ID,
          fecha: '2026-12-06',
          estado: 'EXCUSA',
          observacion_excusa: 'Permiso escolar',
        }),
        { onConflict: 'asignacion_id,estudiante_id,fecha' },
      );
    });

    it('guardarPaseListaPorExcepcion valida pertenencia al grupo y separa upsert de excepciones y delete de PRESENTE', async () => {
      const savedRows = [
        crearAsistenciaRowMock({
          estudiante_id: EST_1_ID,
          estado: 'AUSENTE',
        }),
        crearAsistenciaRowMock({
          estudiante_id: EST_3_ID,
          estado: 'EXCUSA',
          observacion_excusa: 'Cita odontológica',
        }),
      ];
      const { client, spies } = crearSupabaseAsistenciaMock({
        upsertLoteRows: savedRows,
      });
      const service = createAsistenciaService(client);

      const result = await service.guardarPaseListaPorExcepcion({
        asignacion_id: ASIGNACION_ID,
        fecha: '2026-12-06',
        registros: [
          { estudiante_id: EST_1_ID, estado: 'AUSENTE' },
          { estudiante_id: EST_2_ID, estado: 'PRESENTE' },
          {
            estudiante_id: EST_3_ID,
            estado: 'EXCUSA',
            observacion_excusa: 'Cita odontológica',
          },
        ],
      });

      expect(result.excepcionesGuardadas).toEqual(savedRows);
      expect(result.revertidosAPresenteIds).toEqual([EST_2_ID]);

      expect(spies.upsertMock).toHaveBeenCalledTimes(1);
      const [upsertPayloads, upsertOptions] = spies.upsertMock.mock.calls[0] as [
        Array<Record<string, unknown>>,
        { onConflict: string },
      ];
      expect(upsertOptions).toEqual({
        onConflict: 'asignacion_id,estudiante_id,fecha',
      });
      expect(upsertPayloads).toHaveLength(2);
      expect(upsertPayloads[0]).toMatchObject({
        docente_id: DOCENTE_ID,
        estudiante_id: EST_1_ID,
        estado: 'AUSENTE',
        observacion_excusa: null,
      });
      expect(upsertPayloads[1]).toMatchObject({
        docente_id: DOCENTE_ID,
        estudiante_id: EST_3_ID,
        estado: 'EXCUSA',
        observacion_excusa: 'Cita odontológica',
      });

      expect(spies.deleteMock).toHaveBeenCalledTimes(1);
      expect(spies.deleteEqDocenteLoteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
      expect(spies.deleteInMock).toHaveBeenCalledWith('estudiante_id', [
        EST_2_ID,
      ]);
    });

    it('guardarPaseListaPorExcepcion rechaza estudiantes que no pertenecen al grupo', async () => {
      const { client, spies } = crearSupabaseAsistenciaMock();
      const service = createAsistenciaService(client);

      await expect(
        service.guardarPaseListaPorExcepcion({
          asignacion_id: ASIGNACION_ID,
          fecha: '2026-12-06',
          registros: [{ estudiante_id: EST_EXTERNO_ID, estado: 'AUSENTE' }],
        }),
      ).rejects.toThrow(
        'Uno o más estudiantes no pertenecen al grupo de esta asignación.',
      );

      expect(spies.upsertMock).not.toHaveBeenCalled();
      expect(spies.deleteMock).not.toHaveBeenCalled();
    });
  });

  describe('encolarAsistenciaOffline', () => {
    it('retorna false sin encolar cuando window es undefined (guarda SSR)', async () => {
      expect(typeof window).toBe('undefined');
      const enqueueMock = vi.fn();
      const queueMock = { enqueue: enqueueMock } as unknown as OfflineQueue;

      const encolado = await encolarAsistenciaOffline(
        {
          asignacion_id: ASIGNACION_ID,
          estudiante_id: EST_1_ID,
          fecha: '2026-12-06',
          estado: 'AUSENTE',
        },
        queueMock,
      );

      expect(encolado).toBe(false);
      expect(enqueueMock).not.toHaveBeenCalled();
    });

    it('encola en navegador simulado con onConflict correcto y retorna true', async () => {
      vi.stubGlobal('window', {});
      const enqueueMock = vi.fn().mockResolvedValue(undefined);
      const queueMock = { enqueue: enqueueMock } as unknown as OfflineQueue;

      const encolado = await encolarAsistenciaOffline(
        {
          asignacion_id: ASIGNACION_ID,
          estudiante_id: EST_1_ID,
          fecha: '2026-12-06',
          estado: 'EXCUSA',
          observacion_excusa: '  Cita médica  ',
        },
        queueMock,
      );

      expect(encolado).toBe(true);
      expect(enqueueMock).toHaveBeenCalledWith({
        table: 'asistencias',
        op: 'upsert',
        onConflict: 'asignacion_id,estudiante_id,fecha',
        payload: {
          asignacion_id: ASIGNACION_ID,
          estudiante_id: EST_1_ID,
          fecha: '2026-12-06',
          estado: 'EXCUSA',
          observacion_excusa: 'Cita médica',
        },
      });
    });
  });
});
