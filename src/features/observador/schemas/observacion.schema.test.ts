import { describe, expect, it } from 'vitest';
import {
  AnularObservacionSchema,
  CategoriaObservacionSchema,
  ObservacionSchema,
} from '@/features/observador/schemas/observacion.schema';

const VALID_ID = '11111111-1111-4111-8111-111111111111';
const VALID_ASIGNACION_ID = '22222222-2222-4222-8222-222222222222';
const VALID_ESTUDIANTE_ID = '33333333-3333-4333-8333-333333333333';

describe('observacion.schema', () => {
  describe('CategoriaObservacionSchema', () => {
    it('acepta las cinco categorías permitidas', () => {
      const categorias = [
        'TAREA',
        'CONVIVENCIA',
        'PARTICIPACION',
        'ACADEMICO',
        'OTRO',
      ] as const;

      for (const categoria of categorias) {
        expect(CategoriaObservacionSchema.safeParse(categoria).success).toBe(
          true,
        );
      }
    });

    it('rechaza una categoría fuera del ENUM', () => {
      const result = CategoriaObservacionSchema.safeParse('DISCIPLINA');
      expect(result.success).toBe(false);
    });
  });

  describe('ObservacionSchema', () => {
    it('valida una observación válida sin id y recorta espacios de fecha y nota_rapida', () => {
      const result = ObservacionSchema.safeParse({
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: ' 2026-12-06 ',
        categoria: 'CONVIVENCIA',
        nota_rapida: '  Ayudó a organizar el salón con respeto.  ',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBeUndefined();
        expect(result.data.fecha).toBe('2026-12-06');
        expect(result.data.nota_rapida).toBe(
          'Ayudó a organizar el salón con respeto.',
        );
      }
    });

    it('valida una observación válida con id UUID opcional', () => {
      const result = ObservacionSchema.safeParse({
        id: VALID_ID,
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '2026-12-06',
        categoria: 'TAREA',
        nota_rapida: 'Entregó el taller completo.',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe(VALID_ID);
      }
    });

    it('rechaza UUID malformados en id, asignacion_id o estudiante_id', () => {
      const badId = ObservacionSchema.safeParse({
        id: 'no-es-uuid',
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '2026-12-06',
        categoria: 'OTRO',
        nota_rapida: 'Nota suficientemente larga.',
      });
      const badAsignacion = ObservacionSchema.safeParse({
        asignacion_id: 'asignacion-invalida',
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '2026-12-06',
        categoria: 'OTRO',
        nota_rapida: 'Nota suficientemente larga.',
      });
      const badEstudiante = ObservacionSchema.safeParse({
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: '12345',
        fecha: '2026-12-06',
        categoria: 'OTRO',
        nota_rapida: 'Nota suficientemente larga.',
      });

      expect(badId.success).toBe(false);
      expect(badAsignacion.success).toBe(false);
      expect(badEstudiante.success).toBe(false);
    });

    it('rechaza fechas fuera de YYYY-MM-DD o inválidas en el calendario', () => {
      const badFormat = ObservacionSchema.safeParse({
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '06-12-2026',
        categoria: 'ACADEMICO',
        nota_rapida: 'Resolvió los ejercicios.',
      });
      const invalidDate = ObservacionSchema.safeParse({
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '2026-02-30',
        categoria: 'ACADEMICO',
        nota_rapida: 'Resolvió los ejercicios.',
      });

      expect(badFormat.success).toBe(false);
      expect(invalidDate.success).toBe(false);
    });

    it('rechaza categoría fuera del ENUM', () => {
      const result = ObservacionSchema.safeParse({
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '2026-12-06',
        categoria: 'DISCIPLINA',
        nota_rapida: 'Observación de prueba.',
      });

      expect(result.success).toBe(false);
    });

    it('rechaza nota_rapida con menos de 5 caracteres tras trim() o más de 1000', () => {
      const muyCortaConEspacios = ObservacionSchema.safeParse({
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '2026-12-06',
        categoria: 'PARTICIPACION',
        nota_rapida: '   hola   ',
      });
      const limiteExactoMinimo = ObservacionSchema.safeParse({
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '2026-12-06',
        categoria: 'PARTICIPACION',
        nota_rapida: '  12345  ',
      });
      const muyLarga = ObservacionSchema.safeParse({
        asignacion_id: VALID_ASIGNACION_ID,
        estudiante_id: VALID_ESTUDIANTE_ID,
        fecha: '2026-12-06',
        categoria: 'PARTICIPACION',
        nota_rapida: 'a'.repeat(1001),
      });

      expect(muyCortaConEspacios.success).toBe(false);
      expect(limiteExactoMinimo.success).toBe(true);
      expect(muyLarga.success).toBe(false);
    });
  });

  describe('AnularObservacionSchema', () => {
    it('valida anulación correcta y recorta motivo_anulacion', () => {
      const result = AnularObservacionSchema.safeParse({
        id: VALID_ID,
        motivo_anulacion: '  Registro duplicado por error  ',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.motivo_anulacion).toBe(
          'Registro duplicado por error',
        );
      }
    });

    it('rechaza id inválido', () => {
      const result = AnularObservacionSchema.safeParse({
        id: 'obs-no-uuid',
        motivo_anulacion: 'Error de digitación',
      });

      expect(result.success).toBe(false);
    });

    it('rechaza motivo_anulacion menor a 3 caracteres tras trim() o mayor a 300', () => {
      const cortoTrasTrim = AnularObservacionSchema.safeParse({
        id: VALID_ID,
        motivo_anulacion: '  ab  ',
      });
      const minimoExacto = AnularObservacionSchema.safeParse({
        id: VALID_ID,
        motivo_anulacion: ' ok. ',
      });
      const muyLargo = AnularObservacionSchema.safeParse({
        id: VALID_ID,
        motivo_anulacion: 'x'.repeat(301),
      });

      expect(cortoTrasTrim.success).toBe(false);
      expect(minimoExacto.success).toBe(true);
      expect(muyLargo.success).toBe(false);
    });
  });
});
