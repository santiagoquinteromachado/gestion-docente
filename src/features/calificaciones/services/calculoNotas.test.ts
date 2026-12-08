import { describe, expect, it } from 'vitest';
import {
  calcularPorcentajeAcumulado,
  calcularResumenEstudiantePeriodo,
  calcularResumenMateriaPeriodo,
  redondearDosDecimales,
  redondearUnDecimal,
  validarTopePorcentaje,
} from '@/features/calificaciones/services/calculoNotas';

describe('calculoNotas — redondeo, ponderación exacta y métricas (S6)', () => {
  describe('redondearUnDecimal y redondearDosDecimales', () => {
    it('redondea correctamente a 1 y 2 decimales evitando -0', () => {
      expect(redondearUnDecimal(3.44)).toBe(3.4);
      expect(redondearUnDecimal(3.45)).toBe(3.5);
      expect(redondearUnDecimal(4.99)).toBe(5);
      expect(Object.is(redondearUnDecimal(-0), -0)).toBe(false);
      expect(Object.is(redondearUnDecimal(-0), 0)).toBe(true);
      expect(Object.is(redondearUnDecimal(-0.04), 0)).toBe(true);

      expect(redondearDosDecimales(33.334)).toBe(33.33);
      expect(redondearDosDecimales(33.335)).toBe(33.34);
      expect(Object.is(redondearDosDecimales(-0), -0)).toBe(false);
      expect(Object.is(redondearDosDecimales(-0), 0)).toBe(true);
      expect(Object.is(redondearDosDecimales(-0.004), 0)).toBe(true);
    });
  });

  describe('calcularPorcentajeAcumulado y validarTopePorcentaje', () => {
    it('suma porcentajes en centésimas exactas sin error binario flotante (33.33 + 33.33 + 33.34 === 100)', () => {
      const total = calcularPorcentajeAcumulado([
        { porcentaje: 33.33 },
        { porcentaje: 33.33 },
        { porcentaje: 33.34 },
      ]);

      expect(total).toBe(100);
      expect(
        calcularPorcentajeAcumulado([{ porcentaje: 0.1 }, { porcentaje: 0.2 }]),
      ).toBe(0.3);
      expect(calcularPorcentajeAcumulado([])).toBe(0);
    });

    it('rechaza cuando la suma supera 100% y calcula el disponible exacto', () => {
      const existentes = [
        { id: 'act-1', porcentaje: 40.5 },
        { id: 'act-2', porcentaje: 35.25 },
      ];

      const validacion = validarTopePorcentaje(existentes, 24.26);
      expect(validacion).toEqual({
        totalActual: 75.75,
        totalResultante: 100.01,
        disponible: 24.25,
        excede: true,
      });

      const limiteExacto = validarTopePorcentaje(existentes, 24.25);
      expect(limiteExacto).toEqual({
        totalActual: 75.75,
        totalResultante: 100,
        disponible: 24.25,
        excede: false,
      });
    });

    it('permite editar excluyendo la propia actividad dentro del 100% y rechaza si aun así excede', () => {
      const existentes = [
        { id: 'act-1', porcentaje: 33.33 },
        { id: 'act-2', porcentaje: 33.33 },
        { id: 'act-3', porcentaje: 33.34 },
      ];

      const edicionValida = validarTopePorcentaje(existentes, 33.34, 'act-3');
      expect(edicionValida).toEqual({
        totalActual: 66.66,
        totalResultante: 100,
        disponible: 33.34,
        excede: false,
      });

      const edicionExcedida = validarTopePorcentaje(existentes, 33.35, 'act-3');
      expect(edicionExcedida).toEqual({
        totalActual: 66.66,
        totalResultante: 100.01,
        disponible: 33.34,
        excede: true,
      });
    });
  });

  describe('calcularResumenEstudiantePeriodo', () => {
    it('retorna SIN_NOTAS cuando el estudiante no tiene calificaciones válidas', () => {
      const actividades = [
        { id: 'act-1', porcentaje: 30 },
        { id: 'act-2', porcentaje: 70 },
      ];

      expect(
        calcularResumenEstudiantePeriodo({
          actividades,
          calificacionesPorActividadId: {},
          notaAprobatoria: 3.0,
        }),
      ).toEqual({
        porcentajeEvaluado: 0,
        definitivaAcumulada: null,
        promedioProyectado: null,
        actividadesCalificadas: 0,
        estado: 'SIN_NOTAS',
      });

      expect(
        calcularResumenEstudiantePeriodo({
          actividades,
          calificacionesPorActividadId: {
            'act-1': null,
            'act-2': undefined,
          },
          notaAprobatoria: 3.0,
        }),
      ).toEqual({
        porcentajeEvaluado: 0,
        definitivaAcumulada: null,
        promedioProyectado: null,
        actividadesCalificadas: 0,
        estado: 'SIN_NOTAS',
      });
    });

    it('calcula definitivaAcumulada, promedioProyectado y estado en el límite exacto de notaAprobatoria = 3.0', () => {
      const actividades = [
        { id: 'act-1', porcentaje: 20 },
        { id: 'act-2', porcentaje: 30 },
        { id: 'act-3', porcentaje: 50 },
      ];

      // 20% * 4.0 + 30% * 3.0 = 0.8 + 0.9 = 1.7 acumulada; proyectada = 1.7 / 0.5 = 3.4
      const parcial = calcularResumenEstudiantePeriodo({
        actividades,
        calificacionesPorActividadId: {
          'act-1': 4.0,
          'act-2': 3.0,
        },
        notaAprobatoria: 3.0,
      });

      expect(parcial).toEqual({
        porcentajeEvaluado: 50,
        definitivaAcumulada: 1.7,
        promedioProyectado: 3.4,
        actividadesCalificadas: 2,
        estado: 'APROBADO',
      });

      // Límite exacto 3.0 -> APROBADO
      const enLimite = calcularResumenEstudiantePeriodo({
        actividades: [{ id: 'act-1', porcentaje: 40 }],
        calificacionesPorActividadId: { 'act-1': 3.0 },
        notaAprobatoria: 3.0,
      });
      expect(enLimite).toEqual({
        porcentajeEvaluado: 40,
        definitivaAcumulada: 1.2,
        promedioProyectado: 3.0,
        actividadesCalificadas: 1,
        estado: 'APROBADO',
      });

      // Debajo del límite: 2.9 -> EN_RIESGO
      const enRiesgo = calcularResumenEstudiantePeriodo({
        actividades: [{ id: 'act-1', porcentaje: 40 }],
        calificacionesPorActividadId: { 'act-1': 2.9 },
        notaAprobatoria: 3.0,
      });
      expect(enRiesgo).toEqual({
        porcentajeEvaluado: 40,
        definitivaAcumulada: 1.2,
        promedioProyectado: 2.9,
        actividadesCalificadas: 1,
        estado: 'EN_RIESGO',
      });
    });

    it('iguala definitivaAcumulada y promedioProyectado cuando el periodo alcanza el 100%', () => {
      const actividades = [
        { id: 'act-1', porcentaje: 33.33 },
        { id: 'act-2', porcentaje: 33.33 },
        { id: 'act-3', porcentaje: 33.34 },
      ];

      const completo = calcularResumenEstudiantePeriodo({
        actividades,
        calificacionesPorActividadId: {
          'act-1': 4.5,
          'act-2': 3.5,
          'act-3': 4.0,
        },
        notaAprobatoria: 3.0,
      });

      expect(completo.porcentajeEvaluado).toBe(100);
      expect(completo.actividadesCalificadas).toBe(3);
      expect(completo.definitivaAcumulada).toBe(4.0);
      expect(completo.promedioProyectado).toBe(4.0);
      expect(completo.definitivaAcumulada).toBe(completo.promedioProyectado);
      expect(completo.estado).toBe('APROBADO');
    });
  });

  describe('calcularResumenMateriaPeriodo', () => {
    it('consolida promedioGeneral, conteos por estado y mapa porEstudiante', () => {
      const actividades = [
        { id: 'act-1', porcentaje: 30 },
        { id: 'act-2', porcentaje: 20 },
      ];

      const resumen = calcularResumenMateriaPeriodo({
        estudiantesIds: ['est-1', 'est-2', 'est-3', 'est-4'],
        actividades,
        calificaciones: [
          // est-1: (4.0*30 + 5.0*20)/50 = 4.4 -> APROBADO
          { actividad_id: 'act-1', estudiante_id: 'est-1', nota: 4.0 },
          { actividad_id: 'act-2', estudiante_id: 'est-1', nota: 5.0 },
          // est-2: 3.0 -> APROBADO
          { actividad_id: 'act-1', estudiante_id: 'est-2', nota: 3.0 },
          // est-3: 2.5 -> EN_RIESGO
          { actividad_id: 'act-2', estudiante_id: 'est-3', nota: 2.5 },
          // est-4: SIN_NOTAS
        ],
        notaAprobatoria: 3.0,
      });

      expect(resumen.porcentajeConfigurado).toBe(50);
      expect(resumen.totalActividades).toBe(2);
      expect(resumen.estudiantesConNotas).toBe(3);
      expect(resumen.aprobados).toBe(2);
      expect(resumen.enRiesgo).toBe(1);
      expect(resumen.sinNotas).toBe(1);
      // (4.4 + 3.0 + 2.5) / 3 = 9.9 / 3 = 3.3
      expect(resumen.promedioGeneral).toBe(3.3);
      expect(resumen.porEstudiante['est-1']).toEqual({
        porcentajeEvaluado: 50,
        definitivaAcumulada: 2.2,
        promedioProyectado: 4.4,
        actividadesCalificadas: 2,
        estado: 'APROBADO',
      });
      expect(resumen.porEstudiante['est-3'].estado).toBe('EN_RIESGO');
      expect(resumen.porEstudiante['est-4']).toEqual({
        porcentajeEvaluado: 0,
        definitivaAcumulada: null,
        promedioProyectado: null,
        actividadesCalificadas: 0,
        estado: 'SIN_NOTAS',
      });
    });

    it('retorna promedioGeneral null cuando ningún estudiante tiene notas', () => {
      const resumen = calcularResumenMateriaPeriodo({
        estudiantesIds: ['est-1', 'est-2'],
        actividades: [{ id: 'act-1', porcentaje: 25 }],
        calificaciones: [],
        notaAprobatoria: 3.0,
      });

      expect(resumen.estudiantesConNotas).toBe(0);
      expect(resumen.sinNotas).toBe(2);
      expect(resumen.promedioGeneral).toBeNull();
    });
  });
});
