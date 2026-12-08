import { describe, expect, it } from 'vitest';
import {
  UTF8_BOM,
  construirNombreArchivoCsv,
  escaparCeldaCsv,
  generarCsvAsistencias,
  generarCsvConsolidado,
  generarCsvObservaciones,
  generarCsvPlaneaciones,
  generarCsvSeguro,
  neutralizarInyeccionFormulaCsv,
  type ReporteAuditoriaCsv,
} from '@/features/auditoria/services/csvExport';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PLAN_ID = '77777777-7777-4777-8777-777777777777';

describe('csvExport — generación segura RFC 4180 y protección anti-fórmulas (S4)', () => {
  describe('neutralizarInyeccionFormulaCsv y escaparCeldaCsv', () => {
    it('neutraliza todos los prefijos peligrosos de CSV/Formula Injection anteponiendo apóstrofe', () => {
      const casosPeligrosos: Array<{ entrada: string; neutralizado: string; escapado: string }> = [
        {
          entrada: '=SUM(A1:A2)',
          neutralizado: "'=SUM(A1:A2)",
          escapado: "'=SUM(A1:A2)",
        },
        {
          entrada: "+cmd|' /C calc'!A0",
          neutralizado: "'+cmd|' /C calc'!A0",
          escapado: "'+cmd|' /C calc'!A0",
        },
        {
          entrada: '-2+3',
          neutralizado: "'-2+3",
          escapado: "'-2+3",
        },
        {
          entrada: '@SUM(1+1)',
          neutralizado: "'@SUM(1+1)",
          escapado: "'@SUM(1+1)",
        },
        {
          entrada: '\t=1+1',
          neutralizado: "'\t=1+1",
          escapado: "'\t=1+1",
        },
        {
          entrada: '\r=1+1',
          neutralizado: "'\r=1+1",
          escapado: "\"'\r=1+1\"",
        },
        {
          entrada: '  =HYPERLINK("https://malicioso.test","clic")',
          neutralizado: '\'  =HYPERLINK("https://malicioso.test","clic")',
          escapado: '"\'  =HYPERLINK(""https://malicioso.test"",""clic"")"',
        },
      ];

      for (const caso of casosPeligrosos) {
        expect(neutralizarInyeccionFormulaCsv(caso.entrada)).toBe(
          caso.neutralizado,
        );
        expect(escaparCeldaCsv(caso.entrada)).toBe(caso.escapado);
      }
    });

    it('escapa según RFC 4180 celdas con comas, comillas dobles, LF y CR sin alterar textos seguros', () => {
      expect(neutralizarInyeccionFormulaCsv('')).toBe('');
      expect(neutralizarInyeccionFormulaCsv('Matemáticas 4°A')).toBe(
        'Matemáticas 4°A',
      );

      expect(escaparCeldaCsv(null)).toBe('');
      expect(escaparCeldaCsv(undefined)).toBe('');
      expect(escaparCeldaCsv(42)).toBe('42');
      expect(escaparCeldaCsv(true)).toBe('true');

      expect(escaparCeldaCsv('Juan, Sofía')).toBe('"Juan, Sofía"');
      expect(escaparCeldaCsv('Tema "Fracciones"')).toBe(
        '"Tema ""Fracciones"""',
      );
      expect(escaparCeldaCsv('Línea 1\nLínea 2')).toBe('"Línea 1\nLínea 2"');
      expect(escaparCeldaCsv('Línea 1\rLínea 2')).toBe('"Línea 1\rLínea 2"');
    });
  });

  describe('generarCsvSeguro', () => {
    it('incluye UTF8_BOM al inicio, separador de filas CRLF y escapes RFC 4180', () => {
      const csv = generarCsvSeguro(
        ['Estudiante', 'Nota'],
        [
          ['Pérez, Sofía', '=1+1'],
          ['Díaz "Mateo"', 'Línea 1\nLínea 2'],
        ],
      );

      expect(csv.startsWith(UTF8_BOM)).toBe(true);
      expect(csv.charCodeAt(0)).toBe(0xfeff);

      const sinBom = csv.slice(1);
      const filas = sinBom.split('\r\n');
      expect(filas).toEqual([
        'Estudiante,Nota',
        '"Pérez, Sofía",\'=1+1',
        '"Díaz ""Mateo""","Línea 1\nLínea 2"',
      ]);
    });
  });

  describe('generadores por módulo y consolidado', () => {
    it('generarCsvAsistencias exporta encabezados, datos del estudiante y protege fórmulas', () => {
      const csv = generarCsvAsistencias([
        {
          fecha: '2026-12-05',
          estado: 'EXCUSA',
          observacion_excusa: '=CMD|calc!A0',
          estudiante: { numero_lista: 3, nombre_completo: 'Lucía, Gómez' },
          carga: { materia: 'Matemáticas', grupo: { nombre: '4°A' } },
        },
        {
          fecha: '2026-12-06',
          estado: 'AUSENTE',
          observacion_excusa: null,
          estudiante: null,
          carga: null,
        },
      ]);

      expect(csv.startsWith(UTF8_BOM)).toBe(true);
      const lineas = csv.slice(1).split('\r\n');
      expect(lineas[0]).toBe(
        'Fecha,Grupo,Materia,N° Lista,Estudiante,Estado,Observación / Excusa',
      );
      expect(lineas[1]).toBe(
        '2026-12-05,4°A,Matemáticas,3,"Lucía, Gómez",EXCUSA,\'=CMD|calc!A0',
      );
      expect(lineas[2]).toBe('2026-12-06,,,,,AUSENTE,');
    });

    it('generarCsvObservaciones incluye estado Activa/Anulada, Revisada en PC y Motivo anulación', () => {
      const csv = generarCsvObservaciones([
        {
          fecha: '2026-12-04',
          categoria: 'CONVIVENCIA',
          nota_rapida: 'Conversación en fila',
          detalle_formal: null,
          revisada_en_pc: false,
          anulada: true,
          motivo_anulacion: 'Registro duplicado por error',
          estudiante: { numero_lista: 7, nombre_completo: 'Mateo Ruiz' },
          carga: { materia: 'Ética', grupo: { nombre: '5°B' } },
        },
        {
          fecha: '2026-12-05',
          categoria: 'ACADEMICA',
          nota_rapida: 'Excelente lectura',
          detalle_formal: 'Participó activamente en taller.',
          revisada_en_pc: true,
          anulada: false,
          motivo_anulacion: null,
          estudiante: { numero_lista: 8, nombre_completo: 'Sara León' },
          carga: { materia: 'Lenguaje', grupo: { nombre: '5°B' } },
        },
      ]);

      const lineas = csv.slice(1).split('\r\n');
      expect(lineas[0]).toBe(
        'Fecha,Grupo,Materia,N° Lista,Estudiante,Categoría,Nota rápida,Detalle formal,Revisada en PC,Estado,Motivo anulación',
      );
      expect(lineas[1]).toBe(
        '2026-12-04,5°B,Ética,7,Mateo Ruiz,CONVIVENCIA,Conversación en fila,,No,Anulada,Registro duplicado por error',
      );
      expect(lineas[2]).toBe(
        '2026-12-05,5°B,Lenguaje,8,Sara León,ACADEMICA,Excelente lectura,Participó activamente en taller.,Sí,Activa,',
      );
    });

    it('generarCsvPlaneaciones resume URLs de objeto, strings heredados y archivos storage', () => {
      const storagePath = `${DOCENTE_ID}/planeaciones/${PLAN_ID}/abc-guia.pdf`;
      const csv = generarCsvPlaneaciones([
        {
          fecha_clase: '2026-12-07',
          tema: 'Fracciones',
          objetivo_pedagogico: 'Identificar numerador y denominador.',
          ejecutada: true,
          recursos_urls: [
            { titulo: 'Video', url: 'https://aulaclara.edu.co/video' },
            'https://aulaclara.edu.co/ficha.pdf',
            {
              tipo: 'storage',
              bucket: 'guias',
              path: storagePath,
              nombre: 'guia_fracciones.pdf',
              mimeType: 'application/pdf',
              tamanoBytes: 1024,
            },
          ],
          carga: { materia: 'Matemáticas', grupo: { nombre: '4°A' } },
        },
      ]);

      const lineas = csv.slice(1).split('\r\n');
      expect(lineas[0]).toBe(
        'Fecha clase,Grupo,Materia,Tema,Objetivo pedagógico,Estado,Total recursos,Resumen recursos',
      );
      expect(lineas[1]).toBe(
        '2026-12-07,4°A,Matemáticas,Fracciones,Identificar numerador y denominador.,Ejecutada,3,Video (https://aulaclara.edu.co/video) | https://aulaclara.edu.co/ficha.pdf | Archivo: guia_fracciones.pdf',
      );
    });

    it('generarCsvConsolidado incluye secciones RESUMEN, ASISTENCIA, OBSERVACION y PLANEACION', () => {
      const storagePath = `${DOCENTE_ID}/planeaciones/${PLAN_ID}/def-taller.png`;
      const reporte: ReporteAuditoriaCsv = {
        filtros: { fechaInicio: '2026-12-01', fechaFin: '2026-12-07' },
        metricas: {
          asistencias: {
            total: 1,
            presente: 0,
            ausente: 1,
            tardanza: 0,
            excusa: 0,
          },
          observaciones: {
            total: 2,
            activas: 1,
            pendientesRevisionPc: 0,
            formalizadas: 1,
            anuladas: 1,
          },
          planeaciones: {
            total: 1,
            ejecutadas: 0,
            pendientes: 1,
            porcentajeEjecucion: 0,
          },
        },
        asistencias: [
          {
            fecha: '2026-12-02',
            estado: 'AUSENTE',
            observacion_excusa: null,
            estudiante: { numero_lista: 1, nombre_completo: 'Ana Pérez' },
            carga: { materia: 'Ciencias', grupo: { nombre: '4°A' } },
          },
        ],
        observaciones: [
          {
            fecha: '2026-12-03',
            categoria: 'ACADEMICA',
            nota_rapida: 'Buen desempeño',
            detalle_formal: 'Completó guía',
            revisada_en_pc: true,
            anulada: false,
            motivo_anulacion: null,
            estudiante: { numero_lista: 2, nombre_completo: 'Luis Castro' },
            carga: { materia: 'Ciencias', grupo: { nombre: '4°A' } },
          },
          {
            fecha: '2026-12-04',
            categoria: 'CONVIVENCIA',
            nota_rapida: 'Error de captura',
            detalle_formal: null,
            revisada_en_pc: false,
            anulada: true,
            motivo_anulacion: 'Estudiante equivocado',
            estudiante: { numero_lista: 3, nombre_completo: 'Sofía Mora' },
            carga: { materia: 'Ciencias', grupo: { nombre: '4°A' } },
          },
        ],
        planeaciones: [
          {
            fecha_clase: '2026-12-05',
            tema: 'Ciclo del agua',
            objetivo_pedagogico: 'Describir evaporación y condensación',
            ejecutada: false,
            recursos_urls: [],
            recursos: [
              {
                tipo: 'storage',
                bucket: 'guias',
                path: storagePath,
                nombre: 'ciclo_agua.png',
                mimeType: 'image/png',
                tamanoBytes: 2048,
              },
            ],
            carga: { materia: 'Ciencias', grupo: { nombre: '4°A' } },
          },
        ],
      };

      const csv = generarCsvConsolidado(reporte);
      expect(csv.startsWith(UTF8_BOM)).toBe(true);
      const lineas = csv.slice(1).split('\r\n');

      expect(lineas[0]).toBe(
        'Módulo,Fecha,Grupo,Materia,Estudiante,Estado / Categoría,Resumen / Tema,Detalle / Observación',
      );
      expect(lineas[1]).toContain('RESUMEN,2026-12-01 a 2026-12-07,,,,ASISTENCIAS,');
      expect(lineas[2]).toContain('RESUMEN,2026-12-01 a 2026-12-07,,,,OBSERVACIONES,');
      expect(lineas[3]).toContain('RESUMEN,2026-12-01 a 2026-12-07,,,,PLANEACIONES,Total: 1 (0% ejecutadas),');
      expect(lineas[4]).toBe(
        'ASISTENCIA,2026-12-02,4°A,Ciencias,1. Ana Pérez,AUSENTE,Novedad de asistencia,',
      );
      expect(lineas[5]).toBe(
        'OBSERVACION,2026-12-03,4°A,Ciencias,2. Luis Castro,ACADEMICA (Formalizada),Buen desempeño,Completó guía',
      );
      expect(lineas[6]).toBe(
        'OBSERVACION,2026-12-04,4°A,Ciencias,3. Sofía Mora,CONVIVENCIA (Anulada),Error de captura,Motivo anulación: Estudiante equivocado',
      );
      expect(lineas[7]).toBe(
        'PLANEACION,2026-12-05,4°A,Ciencias,,Pendiente,Ciclo del agua,Describir evaporación y condensación | Recursos (1): Archivo: ciclo_agua.png',
      );
    });
  });

  describe('construirNombreArchivoCsv', () => {
    it('construye nombres de archivo seguros por tipo de exportación y limpia caracteres ajenos a fechas', () => {
      expect(
        construirNombreArchivoCsv('ASISTENCIAS', '2026-12-01', '2026-12-07'),
      ).toBe('aulaclara-asistencias-2026-12-01_a_2026-12-07.csv');
      expect(
        construirNombreArchivoCsv('OBSERVACIONES', '2026-12-01', '2026-12-07'),
      ).toBe('aulaclara-observaciones-2026-12-01_a_2026-12-07.csv');
      expect(
        construirNombreArchivoCsv('PLANEACIONES', '2026-12-01', '2026-12-07'),
      ).toBe('aulaclara-planeaciones-2026-12-01_a_2026-12-07.csv');
      expect(
        construirNombreArchivoCsv(
          'CONSOLIDADO',
          '2026-12-01/../',
          '2026-12-07;drop',
        ),
      ).toBe('aulaclara-consolidado-2026-12-01_a_2026-12-07.csv');
    });
  });
});
