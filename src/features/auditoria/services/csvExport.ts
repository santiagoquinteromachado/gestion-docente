import {
  esRecursoEnlaceObjeto,
  esRecursoStorageGuia,
  normalizarRecursosUrls,
  type RecursoPlaneacionMixto,
} from '@/features/planeacion/schemas/planeacion.schema';
import { redondearUnDecimal } from '@/features/calificaciones/services/calculoNotas';
import type { Json } from '@/shared/supabase/types';
import type { TipoExportacionCsv } from '../schemas/auditoria.schema';

export const UTF8_BOM = '\uFEFF';

const FORMULA_INJECTION_REGEX = /^(?:[=+\-@\t\r]|\s+[=+\-@])/;
const CSV_QUOTE_TRIGGER_REGEX = /[",\r\n]/;

export type ValorCeldaCsv = string | number | boolean | null | undefined;

export type MetricasAuditoria = {
  asistencias: {
    total: number;
    presente: number;
    ausente: number;
    tardanza: number;
    excusa: number;
  };
  observaciones: {
    total: number;
    activas: number;
    pendientesRevisionPc: number;
    formalizadas: number;
    anuladas: number;
  };
  planeaciones: {
    total: number;
    ejecutadas: number;
    pendientes: number;
    porcentajeEjecucion: number;
  };
};

export type MetricasCalificacionesAuditoria = {
  total: number;
  aprobadas: number;
  enRiesgo: number;
  promedioGeneral: number | null;
};

export type AuditoriaEstudianteResumen = {
  numero_lista: number;
  nombre_completo: string;
} | null;

export type AuditoriaCargaResumen = {
  materia: string;
  grupo: {
    nombre: string;
  } | null;
} | null;

export type AsistenciaCsvItem = {
  fecha: string;
  estado: string;
  observacion_excusa: string | null;
  estudiante: AuditoriaEstudianteResumen;
  carga: AuditoriaCargaResumen;
};

export type ObservacionCsvItem = {
  fecha: string;
  categoria: string;
  nota_rapida: string;
  detalle_formal: string | null;
  revisada_en_pc: boolean;
  anulada: boolean;
  motivo_anulacion: string | null;
  estudiante: AuditoriaEstudianteResumen;
  carga: AuditoriaCargaResumen;
};

export type PlaneacionCsvItem = {
  fecha_clase: string;
  tema: string;
  objetivo_pedagogico: string | null;
  ejecutada: boolean;
  recursos_urls: Json;
  recursos?: RecursoPlaneacionMixto[];
  carga: AuditoriaCargaResumen;
};

export type CalificacionCsvItem = {
  nota: number;
  estado_desempeno?: string;
  nota_aprobatoria?: number;
  actividad: {
    fecha: string;
    periodo: number;
    nombre: string;
    porcentaje: number;
  } | null;
  estudiante: AuditoriaEstudianteResumen;
  carga: AuditoriaCargaResumen;
};

export type ReporteAuditoriaCsv = {
  filtros: {
    fechaInicio: string;
    fechaFin: string;
  };
  metricas: MetricasAuditoria;
  asistencias: ReadonlyArray<AsistenciaCsvItem>;
  observaciones: ReadonlyArray<ObservacionCsvItem>;
  planeaciones: ReadonlyArray<PlaneacionCsvItem>;
  calificaciones?: ReadonlyArray<CalificacionCsvItem>;
  metricasCalificaciones?: MetricasCalificacionesAuditoria;
};

/**
 * Neutraliza fórmulas potencialmente ejecutables por Excel/Sheets anteponiendo apóstrofe.
 */
export function neutralizarInyeccionFormulaCsv(valor: string): string {
  if (valor.length === 0) {
    return '';
  }

  return FORMULA_INJECTION_REGEX.test(valor) ? `'${valor}` : valor;
}

/**
 * Escapa y protege una celda CSV frente a separadores, saltos de línea e inyección de fórmulas.
 */
export function escaparCeldaCsv(valor: ValorCeldaCsv): string {
  const texto = valor === null || valor === undefined ? '' : String(valor);
  const seguro = neutralizarInyeccionFormulaCsv(texto);

  if (CSV_QUOTE_TRIGGER_REGEX.test(seguro)) {
    return `"${seguro.replace(/"/g, '""')}"`;
  }

  return seguro;
}

/**
 * Genera contenido CSV UTF-8 con BOM y terminadores CRLF compatible con Excel.
 */
export function generarCsvSeguro(
  encabezados: ReadonlyArray<string>,
  filas: ReadonlyArray<ReadonlyArray<ValorCeldaCsv>>,
): string {
  const lineaEncabezado = encabezados.map(escaparCeldaCsv).join(',');
  const lineasFilas = filas.map((fila) => fila.map(escaparCeldaCsv).join(','));
  return UTF8_BOM + [lineaEncabezado, ...lineasFilas].join('\r\n');
}

function resumirRecursosPlaneacion(item: PlaneacionCsvItem): {
  total: number;
  resumen: string;
} {
  const recursos =
    item.recursos !== undefined
      ? item.recursos
      : normalizarRecursosUrls(item.recursos_urls);

  const etiquetas = recursos.map((recurso) => {
    if (esRecursoStorageGuia(recurso)) {
      return `Archivo: ${recurso.nombre}`;
    }
    if (esRecursoEnlaceObjeto(recurso)) {
      return `${recurso.titulo} (${recurso.url})`;
    }
    return recurso;
  });

  return {
    total: recursos.length,
    resumen: etiquetas.join(' | '),
  };
}

export function generarCsvAsistencias(
  asistencias: ReadonlyArray<AsistenciaCsvItem>,
): string {
  const encabezados = [
    'Fecha',
    'Grupo',
    'Materia',
    'N° Lista',
    'Estudiante',
    'Estado',
    'Observación / Excusa',
  ];

  const filas: ValorCeldaCsv[][] = asistencias.map((item) => [
    item.fecha,
    item.carga?.grupo?.nombre ?? '',
    item.carga?.materia ?? '',
    item.estudiante?.numero_lista ?? '',
    item.estudiante?.nombre_completo ?? '',
    item.estado,
    item.observacion_excusa ?? '',
  ]);

  return generarCsvSeguro(encabezados, filas);
}

export function generarCsvObservaciones(
  observaciones: ReadonlyArray<ObservacionCsvItem>,
): string {
  const encabezados = [
    'Fecha',
    'Grupo',
    'Materia',
    'N° Lista',
    'Estudiante',
    'Categoría',
    'Nota rápida',
    'Detalle formal',
    'Revisada en PC',
    'Estado',
    'Motivo anulación',
  ];

  const filas: ValorCeldaCsv[][] = observaciones.map((item) => [
    item.fecha,
    item.carga?.grupo?.nombre ?? '',
    item.carga?.materia ?? '',
    item.estudiante?.numero_lista ?? '',
    item.estudiante?.nombre_completo ?? '',
    item.categoria,
    item.nota_rapida,
    item.detalle_formal ?? '',
    item.revisada_en_pc ? 'Sí' : 'No',
    item.anulada ? 'Anulada' : 'Activa',
    item.motivo_anulacion ?? '',
  ]);

  return generarCsvSeguro(encabezados, filas);
}

export function generarCsvPlaneaciones(
  planeaciones: ReadonlyArray<PlaneacionCsvItem>,
): string {
  const encabezados = [
    'Fecha clase',
    'Grupo',
    'Materia',
    'Tema',
    'Objetivo pedagógico',
    'Estado',
    'Total recursos',
    'Resumen recursos',
  ];

  const filas: ValorCeldaCsv[][] = planeaciones.map((item) => {
    const recursos = resumirRecursosPlaneacion(item);
    return [
      item.fecha_clase,
      item.carga?.grupo?.nombre ?? '',
      item.carga?.materia ?? '',
      item.tema,
      item.objetivo_pedagogico ?? '',
      item.ejecutada ? 'Ejecutada' : 'Pendiente',
      recursos.total,
      recursos.resumen,
    ];
  });

  return generarCsvSeguro(encabezados, filas);
}

function resolverEstadoDesempenoCsv(item: CalificacionCsvItem): string {
  if (item.estado_desempeno) {
    return item.estado_desempeno;
  }

  const umbral = item.nota_aprobatoria ?? 3.0;
  return Number(item.nota) >= umbral ? 'Aprobado' : 'En riesgo';
}

function resumirMetricasCalificacionesCsv(
  calificaciones: ReadonlyArray<CalificacionCsvItem>,
): MetricasCalificacionesAuditoria {
  let aprobadas = 0;
  let enRiesgo = 0;
  let sumaDecimas = 0;

  for (const item of calificaciones) {
    if (resolverEstadoDesempenoCsv(item) === 'Aprobado') {
      aprobadas += 1;
    } else {
      enRiesgo += 1;
    }
    sumaDecimas += Math.round(Number(item.nota) * 10);
  }

  const total = calificaciones.length;
  return {
    total,
    aprobadas,
    enRiesgo,
    promedioGeneral:
      total === 0 ? null : redondearUnDecimal(sumaDecimas / (total * 10)),
  };
}

export function generarCsvCalificaciones(
  calificaciones: ReadonlyArray<CalificacionCsvItem>,
): string {
  const encabezados = [
    'Fecha actividad',
    'Periodo',
    'Grupo',
    'Materia',
    'Actividad',
    'Porcentaje',
    'N° Lista',
    'Estudiante',
    'Nota',
    'Estado',
  ];

  const filas: ValorCeldaCsv[][] = calificaciones.map((item) => [
    item.actividad?.fecha ?? '',
    item.actividad ? `P${item.actividad.periodo}` : '',
    item.carga?.grupo?.nombre ?? '',
    item.carga?.materia ?? '',
    item.actividad?.nombre ?? '',
    item.actividad ? `${item.actividad.porcentaje}%` : '',
    item.estudiante?.numero_lista ?? '',
    item.estudiante?.nombre_completo ?? '',
    Number(item.nota).toFixed(1),
    resolverEstadoDesempenoCsv(item),
  ]);

  return generarCsvSeguro(encabezados, filas);
}

export function generarCsvConsolidado(reporte: ReporteAuditoriaCsv): string {
  const encabezados = [
    'Módulo',
    'Fecha',
    'Grupo',
    'Materia',
    'Estudiante',
    'Estado / Categoría',
    'Resumen / Tema',
    'Detalle / Observación',
  ];

  const rango = `${reporte.filtros.fechaInicio} a ${reporte.filtros.fechaFin}`;
  const filas: ValorCeldaCsv[][] = [
    [
      'RESUMEN',
      rango,
      '',
      '',
      '',
      'ASISTENCIAS',
      `Total novedades: ${reporte.metricas.asistencias.total}`,
      `Presente: ${reporte.metricas.asistencias.presente} | Ausente: ${reporte.metricas.asistencias.ausente} | Tardanza: ${reporte.metricas.asistencias.tardanza} | Excusa: ${reporte.metricas.asistencias.excusa}`,
    ],
    [
      'RESUMEN',
      rango,
      '',
      '',
      '',
      'OBSERVACIONES',
      `Total: ${reporte.metricas.observaciones.total}`,
      `Activas: ${reporte.metricas.observaciones.activas} | Pendientes PC: ${reporte.metricas.observaciones.pendientesRevisionPc} | Formalizadas: ${reporte.metricas.observaciones.formalizadas} | Anuladas: ${reporte.metricas.observaciones.anuladas}`,
    ],
    [
      'RESUMEN',
      rango,
      '',
      '',
      '',
      'PLANEACIONES',
      `Total: ${reporte.metricas.planeaciones.total} (${reporte.metricas.planeaciones.porcentajeEjecucion}% ejecutadas)`,
      `Ejecutadas: ${reporte.metricas.planeaciones.ejecutadas} | Pendientes: ${reporte.metricas.planeaciones.pendientes}`,
    ],
  ];

  if (reporte.calificaciones !== undefined) {
    const metricasCal =
      reporte.metricasCalificaciones ??
      resumirMetricasCalificacionesCsv(reporte.calificaciones);
    const promedioTexto =
      metricasCal.promedioGeneral !== null
        ? metricasCal.promedioGeneral.toFixed(1)
        : 'N/A';

    filas.push([
      'RESUMEN',
      rango,
      '',
      '',
      '',
      'CALIFICACIONES',
      `Total: ${metricasCal.total} (Promedio: ${promedioTexto})`,
      `Aprobadas: ${metricasCal.aprobadas} | En riesgo: ${metricasCal.enRiesgo}`,
    ]);
  }

  for (const asistencia of reporte.asistencias) {
    filas.push([
      'ASISTENCIA',
      asistencia.fecha,
      asistencia.carga?.grupo?.nombre ?? '',
      asistencia.carga?.materia ?? '',
      asistencia.estudiante
        ? `${asistencia.estudiante.numero_lista}. ${asistencia.estudiante.nombre_completo}`
        : '',
      asistencia.estado,
      'Novedad de asistencia',
      asistencia.observacion_excusa ?? '',
    ]);
  }

  for (const observacion of reporte.observaciones) {
    const estadoObs = observacion.anulada
      ? `${observacion.categoria} (Anulada)`
      : `${observacion.categoria} (${observacion.revisada_en_pc ? 'Formalizada' : 'Pendiente PC'})`;
    const detallePartes = [
      observacion.detalle_formal ?? '',
      observacion.anulada && observacion.motivo_anulacion
        ? `Motivo anulación: ${observacion.motivo_anulacion}`
        : '',
    ].filter((parte) => parte.length > 0);

    filas.push([
      'OBSERVACION',
      observacion.fecha,
      observacion.carga?.grupo?.nombre ?? '',
      observacion.carga?.materia ?? '',
      observacion.estudiante
        ? `${observacion.estudiante.numero_lista}. ${observacion.estudiante.nombre_completo}`
        : '',
      estadoObs,
      observacion.nota_rapida,
      detallePartes.join(' | '),
    ]);
  }

  for (const planeacion of reporte.planeaciones) {
    const recursos = resumirRecursosPlaneacion(planeacion);
    const detallePartes = [
      planeacion.objetivo_pedagogico ?? '',
      recursos.total > 0 ? `Recursos (${recursos.total}): ${recursos.resumen}` : '',
    ].filter((parte) => parte.length > 0);

    filas.push([
      'PLANEACION',
      planeacion.fecha_clase,
      planeacion.carga?.grupo?.nombre ?? '',
      planeacion.carga?.materia ?? '',
      '',
      planeacion.ejecutada ? 'Ejecutada' : 'Pendiente',
      planeacion.tema,
      detallePartes.join(' | '),
    ]);
  }

  if (reporte.calificaciones !== undefined) {
    for (const calificacion of reporte.calificaciones) {
      const estadoCal = resolverEstadoDesempenoCsv(calificacion);
      const periodoTexto = calificacion.actividad
        ? `P${calificacion.actividad.periodo}`
        : '';
      const porcentajeTexto = calificacion.actividad
        ? `${calificacion.actividad.porcentaje}%`
        : '';
      const detallePartes = [
        `Nota: ${Number(calificacion.nota).toFixed(1)}`,
        periodoTexto ? `Periodo: ${periodoTexto}` : '',
        porcentajeTexto ? `Peso: ${porcentajeTexto}` : '',
      ].filter((parte) => parte.length > 0);

      filas.push([
        'CALIFICACION',
        calificacion.actividad?.fecha ?? '',
        calificacion.carga?.grupo?.nombre ?? '',
        calificacion.carga?.materia ?? '',
        calificacion.estudiante
          ? `${calificacion.estudiante.numero_lista}. ${calificacion.estudiante.nombre_completo}`
          : '',
        estadoCal,
        calificacion.actividad?.nombre ?? '',
        detallePartes.join(' | '),
      ]);
    }
  }

  return generarCsvSeguro(encabezados, filas);
}

const SLUG_POR_TIPO: Record<TipoExportacionCsv, string> = {
  ASISTENCIAS: 'asistencias',
  OBSERVACIONES: 'observaciones',
  PLANEACIONES: 'planeaciones',
  CALIFICACIONES: 'calificaciones',
  CONSOLIDADO: 'consolidado',
};

export function construirNombreArchivoCsv(
  tipo: TipoExportacionCsv,
  fechaInicio: string,
  fechaFin: string,
): string {
  const slug = SLUG_POR_TIPO[tipo];
  const inicioSeguro = fechaInicio.replace(/[^0-9-]/g, '');
  const finSeguro = fechaFin.replace(/[^0-9-]/g, '');
  return `aulaclara-${slug}-${inicioSeguro}_a_${finSeguro}.csv`;
}
