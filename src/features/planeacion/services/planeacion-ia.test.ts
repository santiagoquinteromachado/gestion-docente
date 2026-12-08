import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DomainError } from '@/shared/errors/DomainError';
import type { Database, Tables } from '@/shared/supabase/types';
import {
  ActualizarPlaneacionSchema,
  CrearPlaneacionSchema,
  GenerarJustificacionIaSchema,
} from '@/features/planeacion/schemas/planeacion.schema';
import { createPlaneacionService } from '@/features/planeacion/services/planeacion.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ASIGNACION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const GRUPO_ID = '22222222-2222-4222-8222-222222222222';
const PLAN_ID = '77777777-7777-4777-8777-777777777777';

function crearCargaRow(
  overrides: Partial<Tables<'carga_academica'>> = {},
): Tables<'carga_academica'> {
  return {
    id: ASIGNACION_ID,
    docente_id: DOCENTE_ID,
    grupo_id: GRUPO_ID,
    materia: 'Ciencias Naturales',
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
    asignacion_id: ASIGNACION_ID,
    fecha_clase: '2026-12-08',
    tema: 'Ciclo del agua',
    objetivo_pedagogico: 'Identificar los estados del agua en la naturaleza.',
    justificacion_ia: null,
    recursos_urls: [],
    ejecutada: false,
    created_at: '2026-12-07T12:00:00.000Z',
    ...overrides,
  };
}

describe('planeacion — asistente IA y justificacion_ia (S5)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GenerarJustificacionIaSchema y contrato justificacion_ia', () => {
    it('valida asignacion_id UUID, tema >= 3 caracteres y objetivo opcional', () => {
      const valido = GenerarJustificacionIaSchema.safeParse({
        asignacion_id: ASIGNACION_ID,
        tema: '  Ciclo del agua  ',
        objetivo_pedagogico: '  Observar evaporación y condensación. ',
      });
      expect(valido.success).toBe(true);
      if (valido.success) {
        expect(valido.data.tema).toBe('Ciclo del agua');
        expect(valido.data.objetivo_pedagogico).toBe(
          'Observar evaporación y condensación.',
        );
      }

      expect(
        GenerarJustificacionIaSchema.safeParse({
          asignacion_id: ASIGNACION_ID,
          tema: 'Fracciones',
        }).success,
      ).toBe(true);

      expect(
        GenerarJustificacionIaSchema.safeParse({
          asignacion_id: 'no-uuid',
          tema: 'Ciclo del agua',
        }).success,
      ).toBe(false);

      expect(
        GenerarJustificacionIaSchema.safeParse({
          asignacion_id: ASIGNACION_ID,
          tema: '  ab ',
        }).success,
      ).toBe(false);
    });

    it('valida trim y límite de 2500 caracteres en justificacion_ia en Crear y Actualizar', () => {
      const crearOk = CrearPlaneacionSchema.safeParse({
        asignacion_id: ASIGNACION_ID,
        fecha_clase: '2026-12-08',
        tema: 'Ciclo del agua',
        justificacion_ia: '  Justificación pedagógica validada.  ',
      });
      expect(crearOk.success).toBe(true);
      if (crearOk.success) {
        expect(crearOk.data.justificacion_ia).toBe(
          'Justificación pedagógica validada.',
        );
      }

      const excedida = 'x'.repeat(2501);
      expect(
        CrearPlaneacionSchema.safeParse({
          asignacion_id: ASIGNACION_ID,
          fecha_clase: '2026-12-08',
          tema: 'Ciclo del agua',
          justificacion_ia: excedida,
        }).success,
      ).toBe(false);

      expect(
        ActualizarPlaneacionSchema.safeParse({
          id: PLAN_ID,
          asignacion_id: ASIGNACION_ID,
          fecha_clase: '2026-12-08',
          tema: 'Ciclo del agua',
          justificacion_ia: excedida,
        }).success,
      ).toBe(false);
    });
  });

  describe('persistencia de justificacion_ia en crearPlaneacion y actualizarPlaneacion', () => {
    it('persiste justificacion_ia con trim y normaliza cadena vacía a null', async () => {
      const insertPayloads: Array<Record<string, unknown>> = [];
      const updatePayloads: Array<Record<string, unknown>> = [];

      const client = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn((table: string) => {
          if (table === 'carga_academica') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: crearCargaRow(),
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          }

          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: crearPlaneacionRow(),
                    error: null,
                  }),
                }),
              }),
            }),
            insert: vi.fn((payload: Record<string, unknown>) => {
              insertPayloads.push(payload);
              return {
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: crearPlaneacionRow({
                      justificacion_ia: (payload.justificacion_ia ?? null) as
                        | string
                        | null,
                    }),
                    error: null,
                  }),
                }),
              };
            }),
            update: vi.fn((payload: Record<string, unknown>) => {
              updatePayloads.push(payload);
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    select: vi.fn().mockReturnValue({
                      single: vi.fn().mockResolvedValue({
                        data: crearPlaneacionRow({
                          justificacion_ia: (payload.justificacion_ia ??
                            null) as string | null,
                        }),
                        error: null,
                      }),
                    }),
                  }),
                }),
              };
            }),
          };
        }),
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);

      await service.crearPlaneacion({
        asignacion_id: ASIGNACION_ID,
        fecha_clase: '2026-12-08',
        tema: 'Ciclo del agua',
        justificacion_ia: '  Ayuda a comprender fenómenos cotidianos.  ',
      });
      await service.crearPlaneacion({
        asignacion_id: ASIGNACION_ID,
        fecha_clase: '2026-12-08',
        tema: 'Ciclo del agua',
        justificacion_ia: '   ',
      });

      expect(insertPayloads[0]?.justificacion_ia).toBe(
        'Ayuda a comprender fenómenos cotidianos.',
      );
      expect(insertPayloads[1]?.justificacion_ia).toBeNull();

      await service.actualizarPlaneacion({
        id: PLAN_ID,
        asignacion_id: ASIGNACION_ID,
        fecha_clase: '2026-12-08',
        tema: 'Ciclo del agua',
        justificacion_ia: '  Nueva justificación editada. ',
      });
      await service.actualizarPlaneacion({
        id: PLAN_ID,
        asignacion_id: ASIGNACION_ID,
        fecha_clase: '2026-12-08',
        tema: 'Ciclo del agua',
        justificacion_ia: '',
      });

      expect(updatePayloads[0]?.justificacion_ia).toBe(
        'Nueva justificación editada.',
      );
      expect(updatePayloads[1]?.justificacion_ia).toBeNull();
    });
  });

  describe('generarJustificacionIa (Human-in-the-Loop y aislamiento)', () => {
    it('consulta carga_academica por asignacion_id y docente_id, arma el prompt y NO inserta ni actualiza planeaciones', async () => {
      const eqDocenteMock = vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            ...crearCargaRow(),
            grupo: { id: GRUPO_ID, nombre: '4°B', anio_lectivo: 2026 },
          },
          error: null,
        }),
      });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqDocenteMock });
      const selectCargaMock = vi.fn().mockReturnValue({ eq: eqIdMock });

      const planeacionesInsertMock = vi.fn();
      const planeacionesUpdateMock = vi.fn();

      const fromMock = vi.fn((table: string) => {
        if (table === 'carga_academica') {
          return { select: selectCargaMock };
        }
        if (table === 'planeaciones') {
          return {
            insert: planeacionesInsertMock,
            update: planeacionesUpdateMock,
          };
        }
        throw new Error(`Tabla inesperada: ${table}`);
      });

      const client = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: fromMock,
      } as unknown as SupabaseClient<Database>;

      const generarTextoMock = vi
        .fn()
        .mockResolvedValue('  Justificación generada para revisión docente.  ');

      const res = await createPlaneacionService(client).generarJustificacionIa(
        {
          asignacion_id: ASIGNACION_ID,
          tema: 'Estados de la materia',
          objetivo_pedagogico: 'Diferenciar sólido, líquido y gaseoso.',
        },
        { generarTexto: generarTextoMock },
      );

      expect(res).toEqual({
        justificacion: 'Justificación generada para revisión docente.',
      });
      expect(fromMock).toHaveBeenCalledWith('carga_academica');
      expect(eqIdMock).toHaveBeenCalledWith('id', ASIGNACION_ID);
      expect(eqDocenteMock).toHaveBeenCalledWith('docente_id', DOCENTE_ID);

      expect(generarTextoMock).toHaveBeenCalledTimes(1);
      const promptInput = generarTextoMock.mock.calls[0]?.[0] as {
        systemInstruction: string;
        userPrompt: string;
      };
      expect(promptInput.userPrompt).toContain('Grado: 4°B');
      expect(promptInput.userPrompt).toContain(
        'Área / Materia: Ciencias Naturales',
      );
      expect(promptInput.userPrompt).toContain(
        'Tema de la clase: Estados de la materia',
      );
      expect(promptInput.userPrompt).toContain(
        'Objetivo pedagógico: Diferenciar sólido, líquido y gaseoso.',
      );

      // Human-in-the-Loop: nunca persiste automáticamente en planeaciones
      expect(planeacionesInsertMock).not.toHaveBeenCalled();
      expect(planeacionesUpdateMock).not.toHaveBeenCalled();
      expect(fromMock).not.toHaveBeenCalledWith('planeaciones');
    });

    it('rechaza con UNAUTHORIZED, NOT_FOUND y VALIDATION_ERROR sin invocar generarTexto', async () => {
      const generarTextoMock = vi.fn();

      // 1. VALIDATION_ERROR (tema corto)
      const clientValidacion = {
        auth: { getUser: vi.fn() },
        from: vi.fn(),
      } as unknown as SupabaseClient<Database>;

      await expect(
        createPlaneacionService(clientValidacion).generarJustificacionIa(
          { asignacion_id: ASIGNACION_ID, tema: 'ab' },
          { generarTexto: generarTextoMock },
        ),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'VALIDATION_ERROR',
      );
      expect(clientValidacion.auth.getUser).not.toHaveBeenCalled();

      // 2. UNAUTHORIZED (sin sesión)
      const clientSinSesion = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: { message: 'Auth session missing' },
          }),
        },
        from: vi.fn(),
      } as unknown as SupabaseClient<Database>;

      await expect(
        createPlaneacionService(clientSinSesion).generarJustificacionIa(
          { asignacion_id: ASIGNACION_ID, tema: 'Estados de la materia' },
          { generarTexto: generarTextoMock },
        ),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'UNAUTHORIZED',
      );

      // 3. NOT_FOUND (asignación ajena o inexistente)
      const clientNoEncontrada = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: null,
                  error: null,
                }),
              }),
            }),
          }),
        })),
      } as unknown as SupabaseClient<Database>;

      await expect(
        createPlaneacionService(clientNoEncontrada).generarJustificacionIa(
          { asignacion_id: ASIGNACION_ID, tema: 'Estados de la materia' },
          { generarTexto: generarTextoMock },
        ),
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof DomainError && err.code === 'NOT_FOUND',
      );

      expect(generarTextoMock).not.toHaveBeenCalled();
    });
  });
});
