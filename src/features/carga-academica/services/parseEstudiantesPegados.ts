import {
  EstudianteImportadoSchema,
  ListaImportacionSchema,
  type EstudianteImportado,
} from '../schemas/importar-estudiantes.schema';

export type FilaEstudianteParseada = {
  numero_lista: number;
  nombre_completo: string;
  linea_original: string;
  valido: boolean;
  error?: string;
};

export type ResultadoParseEstudiantes = {
  filas: FilaEstudianteParseada[];
  estudiantesValidos: EstudianteImportado[];
  esValido: boolean;
  errores: string[];
};

const PREFIJO_LISTA_REGEX = /^(?:\d+\s*(?:[.)\-–—:]+\s*|\s+)|[•·*\-–—]+\s*)/;

function limpiarNombreEstudiante(linea: string): string {
  const sinPrefijo = linea.trim().replace(PREFIJO_LISTA_REGEX, '');
  return sinPrefijo.replace(/\s+/g, ' ').trim();
}

/**
 * Parsea texto plano pegado desde Excel o Word en una lista numerada secuencialmente
 * de estudiantes, preservando tildes y eñes y reportando filas inválidas para vista previa.
 */
export function parseEstudiantesPegados(
  rawText: string,
): ResultadoParseEstudiantes {
  const lineasNoVacias = rawText
    .split(/\r?\n/)
    .map((linea) => linea.trim())
    .filter((linea) => linea.length > 0);

  const filas: FilaEstudianteParseada[] = [];
  const estudiantesValidos: EstudianteImportado[] = [];
  const errores: string[] = [];

  lineasNoVacias.forEach((lineaOriginal, index) => {
    const numeroLista = index + 1;
    const nombreLimpio = limpiarNombreEstudiante(lineaOriginal);

    const parsed = EstudianteImportadoSchema.safeParse({
      numero_lista: numeroLista,
      nombre_completo: nombreLimpio,
    });

    if (parsed.success) {
      filas.push({
        numero_lista: parsed.data.numero_lista,
        nombre_completo: parsed.data.nombre_completo,
        linea_original: lineaOriginal,
        valido: true,
      });
      estudiantesValidos.push(parsed.data);
    } else {
      const mensajeError =
        parsed.error.issues[0]?.message ?? 'Datos de estudiante inválidos.';
      filas.push({
        numero_lista: numeroLista,
        nombre_completo: nombreLimpio,
        linea_original: lineaOriginal,
        valido: false,
        error: mensajeError,
      });
      errores.push(`Fila ${numeroLista}: ${mensajeError}`);
    }
  });

  const listaParsed = ListaImportacionSchema.safeParse(estudiantesValidos);
  if (!listaParsed.success && filas.length === 0) {
    for (const issue of listaParsed.error.issues) {
      errores.push(issue.message);
    }
  } else if (!listaParsed.success && estudiantesValidos.length > 0) {
    for (const issue of listaParsed.error.issues) {
      errores.push(issue.message);
    }
  }

  const esValido =
    filas.length > 0 &&
    filas.every((fila) => fila.valido) &&
    listaParsed.success;

  return {
    filas,
    estudiantesValidos,
    esValido,
    errores,
  };
}
