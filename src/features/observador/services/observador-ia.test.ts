import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MARCADOR_ESTUDIANTE } from '@/shared/ai/sanitizarPiiEstudiante';
import { DomainError } from '@/shared/errors/DomainError';
import type { Database } from '@/shared/supabase/types';
import type { ObservacionBandejaRow } from '@/features/observador/repositories/observador.repository';
import { SugerirDetalleFormalIaSchema } from '@/features/observador/schemas/observacion.schema';
import { createObservadorService } from '@/features/observador/services/observador.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ASIGNACION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ESTUDIANTE_ID = '33333333-3333-4333-8333-333333333333';
const GRUPO_ID = '22222222-2222-4222-8222-222222222222';
const OBS_ID = '99999999-9999-4999-8999-999999999999';

function crearObservacionContexto(
  overrides: Partial<ObservacionBandejaRow> = {},
): ObservacionBandejaRow {
  return {
    id: OBS_ID,
    docente_id: DOCENTE_ID,
    asignacion_id: ASIGNACION_ID,
    estudiante_id: ESTUDIANTE_ID,
    fecha: '2026-12-08',
    categoria: 'CONVIVENCIA',
    nota_rapida:
      'Camila dialogó con su compañera y Mendoza interrumpió; acudir a madre@correo.com o 3109876543.',
    detalle_formal: null,
    revisada_en_pc: false,
    anulada: false,
    motivo_anulacion: null,
    created_at: '2026-12-08T09:00:00.000Z',
    estudiante: {
      id: ESTUDIANTE_ID,
      numero_lista: 14,
      nombre_completo: 'Camila Andrea Mendoza Ríos',
    },
    carga: {
      id: ASIGNACION_ID,
      materia: 'Lengua Castellana',
      color_hex: '#2563eb',
      activa: true,
      grupo: {
        id: GRUPO_ID,
        nombre: '3°A',
        anio_lectivo: 2026,
      },
    },
    ...overrides,
  };
}

describe('observador — asistente IA y privacidad PII (S5)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('SugerirDetalleFormalIaSchema', () => {
    it('valida UUID de observación y campos opcionales categoria y borrador_actual', () => {
      const ok = SugerirDetalleFormalIaSchema.safeParse({
        id: OBS_ID,
        categoria: 'ACADEMICO',
        borrador_actual: '  Borrador inicial del docente.  ',
      });
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.borrador_actual).toBe('Borrador inicial del docente.');
      }

      expect(SugerirDetalleFormalIaSchema.safeParse({ id: OBS_ID }).success).toBe(
        true,
      );

      expect(
        SugerirDetalleFormalIaSchema.safeParse({ id: 'no-uuid' }).success,
      ).toBe(false);

      expect(
        SugerirDetalleFormalIaSchema.safeParse({
          id: OBS_ID,
          categoria: 'INEXISTENTE',
        }).success,
      ).toBe(false);

      expect(
        SugerirDetalleFormalIaSchema.safeParse({
          id: OBS_ID,
          borrador_actual: 'a'.repeat(2001),
        }).success,
      ).toBe(false);
    });
  });

  describe('sugerirDetalleFormalConIa (PII estricta y Human-in-the-Loop)', () => {
    it('sanitiza PII en nota_rapida y borrador_actual antes de llamar generarTexto y NO modifica observaciones en BD', async () => {
      const correoPrueba = 'madre@correo.com';
      const telefonoPrueba = '3109876543';

      const eqDocenteMock = vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: crearObservacionContexto(),
          error: null,
        }),
      });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqDocenteMock });
      const selectMock = vi.fn().mockReturnValue({ eq: eqIdMock });
      const updateMock = vi.fn();

      const fromMock = vi.fn((table: string) => {
        if (table === 'observaciones') {
          return {
            select: selectMock,
            update: updateMock,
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
        .mockResolvedValue(
          '  Se dialogó con el estudiante sobre las normas de convivencia en el aula.  ',
        );

      const res = await createObservadorService(
        client,
      ).sugerirDetalleFormalConIa(
        {
          id: OBS_ID,
          categoria: 'PARTICIPACION',
          borrador_actual: `Durante la actividad, Camila y Mendoza conversaron; contactar a ${correoPrueba} o ${telefonoPrueba}.`,
        },
        { generarTexto: generarTextoMock },
      );

      expect(res).toEqual({
        sugerencia:
          'Se dialogó con el estudiante sobre las normas de convivencia en el aula.',
      });

      expect(fromMock).toHaveBeenCalledWith('observaciones');
      expect(eqIdMock).toHaveBeenCalledWith('id', OBS_ID);
      expect(eqDocenteMock).toHaveBeenCalledWith('docente_id', DOCENTE_ID);

      // Human-in-the-Loop estricto: jamás escribe en observaciones ni cambia revisada_en_pc
      expect(updateMock).not.toHaveBeenCalled();

      expect(generarTextoMock).toHaveBeenCalledTimes(1);
      const { systemInstruction, userPrompt } = generarTextoMock.mock
        .calls[0]?.[0] as {
        systemInstruction: string;
        userPrompt: string;
      };

      const textoCombinado = `${systemInstruction}\n${userPrompt}`;
      for (const datoPii of [
        'Camila',
        'Andrea',
        'Mendoza',
        'Ríos',
        '14',
        correoPrueba,
        telefonoPrueba,
        ESTUDIANTE_ID,
      ]) {
        expect(textoCombinado).not.toContain(datoPii);
      }

      expect(userPrompt).toContain(MARCADOR_ESTUDIANTE);
      expect(userPrompt).toContain('Categoría: PARTICIPACION');
      expect(userPrompt).toContain('Área / Materia: Lengua Castellana');
      expect(userPrompt).toContain('Grado: 3°A');
      expect(userPrompt).toContain('[correo redactado]');
      expect(userPrompt).toContain('[teléfono redactado]');
    });

    it('rechaza con UNAUTHORIZED, NOT_FOUND y DOMAIN_RULE (anulada) sin invocar generarTexto', async () => {
      const generarTextoMock = vi.fn();

      // 1. UNAUTHORIZED
      const clientSinSesion = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: { message: 'Sin sesión' },
          }),
        },
        from: vi.fn(),
      } as unknown as SupabaseClient<Database>;

      await expect(
        createObservadorService(clientSinSesion).sugerirDetalleFormalConIa(
          { id: OBS_ID },
          { generarTexto: generarTextoMock },
        ),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'UNAUTHORIZED',
      );

      // 2. NOT_FOUND
      const clientNoExiste = {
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
        createObservadorService(clientNoExiste).sugerirDetalleFormalConIa(
          { id: OBS_ID },
          { generarTexto: generarTextoMock },
        ),
      ).rejects.toSatisfy(
        (err: unknown) => err instanceof DomainError && err.code === 'NOT_FOUND',
      );

      // 3. DOMAIN_RULE (observación anulada)
      const clientAnulada = {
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
                  data: crearObservacionContexto({
                    anulada: true,
                    motivo_anulacion: 'Registro duplicado',
                  }),
                  error: null,
                }),
              }),
            }),
          }),
        })),
      } as unknown as SupabaseClient<Database>;

      await expect(
        createObservadorService(clientAnulada).sugerirDetalleFormalConIa(
          { id: OBS_ID },
          { generarTexto: generarTextoMock },
        ),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'DOMAIN_RULE',
      );

      expect(generarTextoMock).not.toHaveBeenCalled();
    });
  });
});
