import {
  generarCsvSeguro,
  type ValorCeldaCsv,
} from '@/features/auditoria/services/csvExport';
import type {
  EstadoDesempeno,
  ResumenEstudiantePeriodo,
} from './calculoNotas';

export type ActividadCsvNotas = {
  id: string;
  nombre: string;
  porcentaje: number;
};

export type EstudianteCsvNotas = {
  numero_lista: number;
  nombre_completo: string;
  notasPorActividadId: Record<string, number | null | undefined>;
  resumen: ResumenEstudiantePeriodo;
};

export type GenerarCsvPlanillaNotasInput = {
  materia: string;
  grupoNombre: string;
  periodo: number;
  notaAprobatoria: number;
  porcentajeConfigurado: number;
  actividades: ReadonlyArray<ActividadCsvNotas>;
  estudiantes: ReadonlyArray<EstudianteCsvNotas>;
};

const ETIQUETA_ESTADO_DESEMPENO: Record<EstadoDesempeno, string> = {
  APROBADO: 'Aprobado',
  EN_RIESGO: 'En riesgo',
  SIN_NOTAS: 'Sin notas',
};

function normalizarSlugAscii(valor: string): string {
  const slug = valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug.length > 0 ? slug : 'general';
}

/**
 * Genera el contenido CSV UTF-8 con BOM y protección anti CSV-Injection de una planilla de notas.
 */
export function generarCsvPlanillaNotas(
  input: GenerarCsvPlanillaNotasInput,
): string {
  const { actividades, estudiantes } = input;

  const encabezados = [
    'N° Lista',
    'Estudiante',
    ...actividades.map(
      (actividad) => `${actividad.nombre} (${actividad.porcentaje}%)`,
    ),
    'Porcentaje evaluado (%)',
    'Definitiva acumulada',
    'Promedio proyectado',
    'Estado',
  ];

  const filas: ValorCeldaCsv[][] = estudiantes.map((estudiante) => {
    const notasActividades = actividades.map((actividad) => {
      const nota = estudiante.notasPorActividadId[actividad.id];
      return nota !== null && nota !== undefined && Number.isFinite(nota)
        ? Number(nota).toFixed(1)
        : '';
    });

    const { resumen } = estudiante;

    return [
      estudiante.numero_lista,
      estudiante.nombre_completo,
      ...notasActividades,
      resumen.porcentajeEvaluado,
      resumen.definitivaAcumulada !== null
        ? resumen.definitivaAcumulada.toFixed(1)
        : '',
      resumen.promedioProyectado !== null
        ? resumen.promedioProyectado.toFixed(1)
        : '',
      ETIQUETA_ESTADO_DESEMPENO[resumen.estado],
    ];
  });

  return generarCsvSeguro(encabezados, filas);
}

/**
 * Construye un nombre de archivo CSV seguro en minúsculas ASCII para exportar notas del periodo.
 */
export function construirNombreArchivoCsvNotas(
  materia: string,
  grupoNombre: string,
  periodo: number,
): string {
  const slugGrupo = normalizarSlugAscii(grupoNombre);
  const slugMateria = normalizarSlugAscii(materia);
  const periodoSeguro = Number.isInteger(periodo) ? periodo : 1;

  return `aulaclara-notas-${slugGrupo}-${slugMateria}-p${periodoSeguro}.csv`;
}
