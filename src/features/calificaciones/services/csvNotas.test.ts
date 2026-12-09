import { describe, expect, it } from 'vitest';
import { UTF8_BOM } from '@/features/auditoria/services/csvExport';
import {
  construirNombreArchivoCsvNotas,
  generarCsvPlanillaNotas,
} from '@/features/calificaciones/services/csvNotas';

describe('csvNotas — exportación CSV segura de planilla de notas (S6)', () => {
  it('incluye UTF8_BOM al inicio, terminadores CRLF y encabezados dinámicos ponderados', () => {
    const csv = generarCsvPlanillaNotas({
      materia: 'Matemáticas',
      grupoNombre: '4°A',
      periodo: 1,
      notaAprobatoria: 3.0,
      porcentajeConfigurado: 50,
      actividades: [
        { id: 'act-1', nombre: 'Quiz', porcentaje: 20 },
        { id: 'act-2', nombre: 'Parcial', porcentaje: 30 },
      ],
      estudiantes: [
        {
          numero_lista: 1,
          nombre_completo: 'Ana Sofía Gómez',
          notasPorActividadId: { 'act-1': 4.5, 'act-2': 4.0 },
          resumen: {
            porcentajeEvaluado: 50,
            definitivaAcumulada: 2.1,
            promedioProyectado: 4.2,
            actividadesCalificadas: 2,
            estado: 'APROBADO',
          },
        },
        {
          numero_lista: 2,
          nombre_completo: 'Bruno Díaz',
          notasPorActividadId: { 'act-1': 2.4 },
          resumen: {
            porcentajeEvaluado: 20,
            definitivaAcumulada: 0.5,
            promedioProyectado: 2.4,
            actividadesCalificadas: 1,
            estado: 'EN_RIESGO',
          },
        },
        {
          numero_lista: 3,
          nombre_completo: 'Camila Torres',
          notasPorActividadId: {},
          resumen: {
            porcentajeEvaluado: 0,
            definitivaAcumulada: null,
            promedioProyectado: null,
            actividadesCalificadas: 0,
            estado: 'SIN_NOTAS',
          },
        },
      ],
    });

    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv.charCodeAt(0)).toBe(0xfeff);

    const sinBom = csv.slice(UTF8_BOM.length);
    const lineas = sinBom.split('\r\n');
    expect(lineas).toHaveLength(4);

    expect(lineas[0]).toBe(
      'N° Lista,Estudiante,Quiz (20%),Parcial (30%),Porcentaje evaluado (%),Definitiva acumulada,Promedio proyectado,Estado',
    );
    expect(lineas[1]).toBe('1,Ana Sofía Gómez,4.5,4.0,50,2.1,4.2,Aprobado');
    expect(lineas[2]).toBe('2,Bruno Díaz,2.4,,20,0.5,2.4,En riesgo');
    expect(lineas[3]).toBe('3,Camila Torres,,,0,,,Sin notas');
  });

  it('escapa comas y comillas dobles según RFC 4180 y neutraliza CSV/Formula Injection en estudiantes y actividades', () => {
    const csv = generarCsvPlanillaNotas({
      materia: 'Español',
      grupoNombre: '5°B',
      periodo: 2,
      notaAprobatoria: 3.0,
      porcentajeConfigurado: 100,
      actividades: [
        { id: 'act-eq', nombre: '=SUM(A1)', porcentaje: 25 },
        { id: 'act-plus', nombre: '+CMD', porcentaje: 25 },
        { id: 'act-quote', nombre: 'Taller, "Lectura"', porcentaje: 50 },
      ],
      estudiantes: [
        {
          numero_lista: 1,
          nombre_completo: '-10',
          notasPorActividadId: { 'act-eq': 3.5 },
          resumen: {
            porcentajeEvaluado: 25,
            definitivaAcumulada: 0.9,
            promedioProyectado: 3.5,
            actividadesCalificadas: 1,
            estado: 'APROBADO',
          },
        },
        {
          numero_lista: 2,
          nombre_completo: '@IMPORT',
          notasPorActividadId: {},
          resumen: {
            porcentajeEvaluado: 0,
            definitivaAcumulada: null,
            promedioProyectado: null,
            actividadesCalificadas: 0,
            estado: 'SIN_NOTAS',
          },
        },
        {
          numero_lista: 3,
          nombre_completo: '\tTAB',
          notasPorActividadId: {},
          resumen: {
            porcentajeEvaluado: 0,
            definitivaAcumulada: null,
            promedioProyectado: null,
            actividadesCalificadas: 0,
            estado: 'SIN_NOTAS',
          },
        },
        {
          numero_lista: 4,
          nombre_completo: '\rCR, "Gómez"',
          notasPorActividadId: {},
          resumen: {
            porcentajeEvaluado: 0,
            definitivaAcumulada: null,
            promedioProyectado: null,
            actividadesCalificadas: 0,
            estado: 'SIN_NOTAS',
          },
        },
      ],
    });

    const lineas = csv.slice(UTF8_BOM.length).split('\r\n');
    expect(lineas[0]).toBe(
      `N° Lista,Estudiante,'=SUM(A1) (25%),'+CMD (25%),"Taller, ""Lectura"" (50%)",Porcentaje evaluado (%),Definitiva acumulada,Promedio proyectado,Estado`,
    );
    expect(lineas[1]).toBe(`1,'-10,3.5,,,25,0.9,3.5,Aprobado`);
    expect(lineas[2]).toBe(`2,'@IMPORT,,,,0,,,Sin notas`);
    expect(lineas[3]).toBe(`3,'\tTAB,,,,0,,,Sin notas`);
    // El valor con \r inicial se neutraliza con ' y además se entrecomilla por contener coma, comillas y \r
    expect(csv).toContain(`4,"'\rCR, ""Gómez"""`);
  });

  it('construirNombreArchivoCsvNotas normaliza slugs ASCII sin tildes ni espacios', () => {
    expect(
      construirNombreArchivoCsvNotas('Educación Física', '4° Águilas', 2),
    ).toBe('aulaclara-notas-4-aguilas-educacion-fisica-p2.csv');

    expect(construirNombreArchivoCsvNotas('Matemáticas', '5B', 4)).toBe(
      'aulaclara-notas-5b-matematicas-p4.csv',
    );

    expect(construirNombreArchivoCsvNotas('   ', '---', 1.5)).toBe(
      'aulaclara-notas-general-general-p1.csv',
    );
  });
});
