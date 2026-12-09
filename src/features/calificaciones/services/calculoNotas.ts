export type EstadoDesempeno = 'SIN_NOTAS' | 'APROBADO' | 'EN_RIESGO';

export const MENSAJE_NOTA_INVALIDA =
  'Ingresa una nota entre 1.0 y 5.0 (puedes escribir 3.4 o 34).';

export type ResultadoNormalizacionNota =
  | { ok: true; vacio: true; valor: null; textoNormalizado: '' }
  | { ok: true; vacio: false; valor: number; textoNormalizado: string }
  | { ok: false; vacio: false; error: string };

const REGEX_ENTERO_UN_DIGITO = /^[1-5]$/;
const REGEX_ENTERO_DOS_DIGITOS = /^(?:[1-4][0-9]|50)$/;
const REGEX_DECIMAL_EXPLICITO = /^(?:[1-4]\.[0-9]|5\.0)$/;

export type ActividadPonderada = {
  id: string;
  porcentaje: number;
};

export type CalificacionParaCalculo = {
  actividad_id: string;
  estudiante_id: string;
  nota: number;
};

export type ValidacionTopePorcentaje = {
  totalActual: number;
  totalResultante: number;
  disponible: number;
  excede: boolean;
};

export type ResumenEstudiantePeriodo = {
  porcentajeEvaluado: number;
  definitivaAcumulada: number | null;
  promedioProyectado: number | null;
  actividadesCalificadas: number;
  estado: EstadoDesempeno;
};

export type ResumenMateriaPeriodo = {
  porcentajeConfigurado: number;
  totalActividades: number;
  estudiantesConNotas: number;
  aprobados: number;
  enRiesgo: number;
  sinNotas: number;
  promedioGeneral: number | null;
  porEstudiante: Record<string, ResumenEstudiantePeriodo>;
};

const CIEN_EN_CENTESIMAS = 10_000;

/**
 * Redondea un número a 1 decimal evitando el signo `-0`.
 */
export function redondearUnDecimal(valor: number): number {
  const redondeado = Math.round((valor + Number.EPSILON) * 10) / 10;
  return redondeado === 0 ? 0 : redondeado;
}

/**
 * Normaliza entradas rápidas de nota (`4` -> `4.0`, `34` -> `3.4`, `3,4` -> `3.4`) en escala 1.0–5.0.
 */
export function normalizarEntradaNota(
  valorCrudo: string,
): ResultadoNormalizacionNota {
  const limpio = valorCrudo.trim();
  if (limpio === '') {
    return {
      ok: true,
      vacio: true,
      valor: null,
      textoNormalizado: '',
    };
  }

  const conPunto = limpio.replace(/,/g, '.');

  if (REGEX_ENTERO_UN_DIGITO.test(conPunto)) {
    const valor = Number(conPunto);
    return {
      ok: true,
      vacio: false,
      valor,
      textoNormalizado: valor.toFixed(1),
    };
  }

  if (REGEX_ENTERO_DOS_DIGITOS.test(conPunto)) {
    const valor = Number(conPunto) / 10;
    return {
      ok: true,
      vacio: false,
      valor,
      textoNormalizado: valor.toFixed(1),
    };
  }

  if (REGEX_DECIMAL_EXPLICITO.test(conPunto)) {
    const valor = Number(conPunto);
    return {
      ok: true,
      vacio: false,
      valor,
      textoNormalizado: valor.toFixed(1),
    };
  }

  return {
    ok: false,
    vacio: false,
    error: MENSAJE_NOTA_INVALIDA,
  };
}

/**
 * Redondea un número a 2 decimales evitando el signo `-0`.
 */
export function redondearDosDecimales(valor: number): number {
  const redondeado = Math.round((valor + Number.EPSILON) * 100) / 100;
  return redondeado === 0 ? 0 : redondeado;
}

/**
 * Suma porcentajes usando centésimas enteras para evitar errores binarios como `33.33 + 33.33 + 33.34`.
 */
export function calcularPorcentajeAcumulado(
  actividades: ReadonlyArray<{ porcentaje: number }>,
): number {
  const totalCentesimas = actividades.reduce(
    (acumulado, actividad) =>
      acumulado + Math.round(Number(actividad.porcentaje) * 100),
    0,
  );
  return totalCentesimas / 100;
}

/**
 * Valida en centésimas enteras si una nueva actividad (o edición) supera el 100% del periodo.
 */
export function validarTopePorcentaje(
  actividadesExistentes: ReadonlyArray<{ id?: string; porcentaje: number }>,
  nuevoPorcentaje: number,
  excluirActividadId?: string,
): ValidacionTopePorcentaje {
  const restantes =
    excluirActividadId !== undefined
      ? actividadesExistentes.filter((item) => item.id !== excluirActividadId)
      : actividadesExistentes;

  const centesimasActual = restantes.reduce(
    (acumulado, item) => acumulado + Math.round(Number(item.porcentaje) * 100),
    0,
  );
  const centesimasNuevo = Math.round(Number(nuevoPorcentaje) * 100);
  const centesimasResultante = centesimasActual + centesimasNuevo;
  const centesimasDisponible = Math.max(0, CIEN_EN_CENTESIMAS - centesimasActual);

  return {
    totalActual: centesimasActual / 100,
    totalResultante: centesimasResultante / 100,
    disponible: centesimasDisponible / 100,
    excede: centesimasResultante > CIEN_EN_CENTESIMAS,
  };
}

/**
 * Calcula definitiva acumulada, promedio proyectado sobre lo evaluado y estado de desempeño de un estudiante.
 */
export function calcularResumenEstudiantePeriodo(input: {
  actividades: ReadonlyArray<ActividadPonderada>;
  calificacionesPorActividadId: Record<string, number | null | undefined>;
  notaAprobatoria: number;
}): ResumenEstudiantePeriodo {
  let actividadesCalificadas = 0;
  let centesimasEvaluadas = 0;
  // Producto entero (décimas de nota * centésimas de porcentaje) para mantener precisión exacta.
  let sumaPonderadaEntera = 0;

  for (const actividad of input.actividades) {
    const notaCruda = input.calificacionesPorActividadId[actividad.id];
    if (
      notaCruda === null ||
      notaCruda === undefined ||
      !Number.isFinite(Number(notaCruda))
    ) {
      continue;
    }

    const decimasNota = Math.round(Number(notaCruda) * 10);
    const centesimasPorcentaje = Math.round(Number(actividad.porcentaje) * 100);

    if (centesimasPorcentaje <= 0) {
      continue;
    }

    actividadesCalificadas += 1;
    centesimasEvaluadas += centesimasPorcentaje;
    sumaPonderadaEntera += decimasNota * centesimasPorcentaje;
  }

  if (actividadesCalificadas === 0 || centesimasEvaluadas === 0) {
    return {
      porcentajeEvaluado: 0,
      definitivaAcumulada: null,
      promedioProyectado: null,
      actividadesCalificadas: 0,
      estado: 'SIN_NOTAS',
    };
  }

  const porcentajeEvaluado = centesimasEvaluadas / 100;
  const definitivaAcumulada = redondearUnDecimal(sumaPonderadaEntera / 100_000);
  const promedioProyectado = redondearUnDecimal(
    sumaPonderadaEntera / (10 * centesimasEvaluadas),
  );
  const estado: EstadoDesempeno =
    promedioProyectado >= Number(input.notaAprobatoria)
      ? 'APROBADO'
      : 'EN_RIESGO';

  return {
    porcentajeEvaluado,
    definitivaAcumulada,
    promedioProyectado,
    actividadesCalificadas,
    estado,
  };
}

/**
 * Calcula métricas consolidadas de la materia en un periodo y el resumen individual por estudiante.
 */
export function calcularResumenMateriaPeriodo(input: {
  estudiantesIds: ReadonlyArray<string>;
  actividades: ReadonlyArray<ActividadPonderada>;
  calificaciones: ReadonlyArray<CalificacionParaCalculo>;
  notaAprobatoria: number;
}): ResumenMateriaPeriodo {
  const porcentajeConfigurado = calcularPorcentajeAcumulado(input.actividades);
  const calificacionesPorEstudiante: Record<string, Record<string, number>> = {};

  for (const calificacion of input.calificaciones) {
    if (!calificacionesPorEstudiante[calificacion.estudiante_id]) {
      calificacionesPorEstudiante[calificacion.estudiante_id] = {};
    }
    calificacionesPorEstudiante[calificacion.estudiante_id][
      calificacion.actividad_id
    ] = Number(calificacion.nota);
  }

  const porEstudiante: Record<string, ResumenEstudiantePeriodo> = {};
  let estudiantesConNotas = 0;
  let aprobados = 0;
  let enRiesgo = 0;
  let sinNotas = 0;
  let sumaPromedios = 0;

  for (const estudianteId of input.estudiantesIds) {
    const resumen = calcularResumenEstudiantePeriodo({
      actividades: input.actividades,
      calificacionesPorActividadId:
        calificacionesPorEstudiante[estudianteId] ?? {},
      notaAprobatoria: input.notaAprobatoria,
    });

    porEstudiante[estudianteId] = resumen;

    if (resumen.estado === 'SIN_NOTAS' || resumen.promedioProyectado === null) {
      sinNotas += 1;
    } else {
      estudiantesConNotas += 1;
      sumaPromedios += resumen.promedioProyectado;
      if (resumen.estado === 'APROBADO') {
        aprobados += 1;
      } else {
        enRiesgo += 1;
      }
    }
  }

  const promedioGeneral =
    estudiantesConNotas === 0
      ? null
      : redondearUnDecimal(sumaPromedios / estudiantesConNotas);

  return {
    porcentajeConfigurado,
    totalActividades: input.actividades.length,
    estudiantesConNotas,
    aprobados,
    enRiesgo,
    sinNotas,
    promedioGeneral,
    porEstudiante,
  };
}
