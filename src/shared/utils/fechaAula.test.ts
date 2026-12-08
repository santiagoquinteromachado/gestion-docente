import { describe, expect, it } from 'vitest';
import {
  AULA_TIMEZONE,
  esFechaAulaValida,
  formatearFechaAulaLegible,
  obtenerFechaAulaHoy,
} from '@/shared/utils/fechaAula';

describe('fechaAula', () => {
  describe('obtenerFechaAulaHoy', () => {
    it('usa America/Bogota como zona horaria por defecto', () => {
      expect(AULA_TIMEZONE).toBe('America/Bogota');
    });

    it('calcula la fecha en America/Bogota después de las 7:00 PM sin saltar al día siguiente UTC', () => {
      // 2026-12-07T01:30:00.000Z corresponde a 2026-12-06 20:30:00 en Colombia (UTC-5)
      const nocheColombia = new Date('2026-12-07T01:30:00.000Z');
      expect(obtenerFechaAulaHoy(nocheColombia)).toBe('2026-12-06');
    });

    it('mantiene el límite exacto de medianoche en America/Bogota (04:59:59Z vs 05:00:00Z)', () => {
      const finDeDiaColombia = new Date('2026-12-07T04:59:59.999Z');
      const inicioDiaSiguienteColombia = new Date('2026-12-07T05:00:00.000Z');

      expect(obtenerFechaAulaHoy(finDeDiaColombia)).toBe('2026-12-06');
      expect(obtenerFechaAulaHoy(inicioDiaSiguienteColombia)).toBe('2026-12-07');
    });

    it('retorna la fecha esperada al mediodía UTC', () => {
      const mediodiaUtc = new Date('2026-12-06T12:00:00.000Z');
      expect(obtenerFechaAulaHoy(mediodiaUtc)).toBe('2026-12-06');
    });
  });

  describe('esFechaAulaValida', () => {
    it('acepta fechas reales en formato YYYY-MM-DD, incluyendo 29 de febrero en año bisiesto', () => {
      expect(esFechaAulaValida('2026-12-06')).toBe(true);
      expect(esFechaAulaValida('2024-02-29')).toBe(true);
      expect(esFechaAulaValida('2026-01-01')).toBe(true);
      expect(esFechaAulaValida('2026-12-31')).toBe(true);
    });

    it('rechaza fechas inexistentes o con formato incorrecto', () => {
      expect(esFechaAulaValida('2026-02-29')).toBe(false);
      expect(esFechaAulaValida('2026-02-30')).toBe(false);
      expect(esFechaAulaValida('2026-04-31')).toBe(false);
      expect(esFechaAulaValida('2026-13-01')).toBe(false);
      expect(esFechaAulaValida('2026-00-10')).toBe(false);
      expect(esFechaAulaValida('06-12-2026')).toBe(false);
      expect(esFechaAulaValida('2026/12/06')).toBe(false);
      expect(esFechaAulaValida('2026-12-6')).toBe(false);
      expect(esFechaAulaValida('')).toBe(false);
    });
  });

  describe('formatearFechaAulaLegible', () => {
    it('formatea YYYY-MM-DD sin desfase de día en America/Bogota', () => {
      const formateada = formatearFechaAulaLegible('2026-12-06').toLowerCase();

      expect(formateada).toContain('2026');
      expect(formateada).toContain('6');
      expect(formateada).toContain('diciembre');
      expect(formateada).not.toContain('5');
      expect(formateada).not.toContain('7');
    });

    it('lanza error si la fecha es inválida', () => {
      expect(() => formatearFechaAulaLegible('2026-02-30')).toThrow(
        'La fecha debe tener formato YYYY-MM-DD válido.',
      );
      expect(() => formatearFechaAulaLegible('06-12-2026')).toThrow();
      expect(() => formatearFechaAulaLegible('')).toThrow();
    });
  });
});
