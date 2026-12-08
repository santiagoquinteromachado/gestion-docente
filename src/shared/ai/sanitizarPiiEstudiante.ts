export const MARCADOR_ESTUDIANTE = 'el estudiante';

const CONECTORES_EXCLUIDOS = new Set([
  'de',
  'la',
  'del',
  'el',
  'los',
  'las',
  'y',
  'e',
  'da',
  'do',
  'das',
  'dos',
  'al',
  'en',
]);

const MAPA_CARACTERES_DIACRITICOS: Record<string, string> = {
  a: '[aáàäâã]',
  e: '[eéèëê]',
  i: '[iíìïî]',
  o: '[oóòöôõ]',
  u: '[uúùüû]',
  n: '[nñ]',
  c: '[cç]',
};

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const DOCUMENTO_EXPLICITO_REGEX =
  /(?<![\p{L}\p{N}_])(?:c\.?\s*c\.?|t\.?\s*i\.?|n\.?u\.?i\.?p\.?|r\.?\s*c\.?|documento(?:\s+de\s+identidad)?|identificaci[oó]n)(?:[ \t]*(?:n[uú]mero|n[oº°]\.?|#|:|-))?[ \t]*[#:=-]?[ \t]*\d[\d. \t-]{4,18}\d(?![\p{L}\p{N}_])/giu;

const TELEFONO_REGEX =
  /(?<![\p{L}\p{N}])(?!\d{4}-\d{2}-\d{2}(?![\p{L}\p{N}]))(?:\+\d{1,3}[ \t.-]?)?(?:\(\d{2,4}\)[ \t.-]?)?(?:\d[ \t.-]?){6,14}\d(?![\p{L}\p{N}])/gu;

const REPETICION_MARCADOR_REGEX =
  /(?<![\p{L}\p{N}_])el estudiante(?:[ \t]*,?[ \t]*el estudiante)+(?![\p{L}\p{N}_])/giu;

function normalizarClave(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function escaparCaracterRegex(ch: string): string {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function construirPatronInsensible(fraseNormalizada: string): string {
  const partes = fraseNormalizada.split(' ').filter((p) => p.length > 0);
  return partes
    .map((palabra) =>
      Array.from(palabra)
        .map((ch) => MAPA_CARACTERES_DIACRITICOS[ch] ?? escaparCaracterRegex(ch))
        .join(''),
    )
    .join('\\s+');
}

function extraerCandidatosNombre(
  nombreCompleto?: string | null,
  aliasAdicionales?: ReadonlyArray<string>,
): string[] {
  const mapaCandidatos = new Map<string, string>();

  const registrar = (raw: string, esFraseCompleta: boolean) => {
    const limpio = normalizarClave(raw);
    if (limpio.length < 2) {
      return;
    }
    if (!esFraseCompleta && CONECTORES_EXCLUIDOS.has(limpio)) {
      return;
    }
    if (esFraseCompleta && !limpio.includes(' ') && CONECTORES_EXCLUIDOS.has(limpio)) {
      return;
    }
    if (!mapaCandidatos.has(limpio)) {
      mapaCandidatos.set(limpio, limpio);
    }
  };

  const fuentes: string[] = [];
  if (typeof nombreCompleto === 'string' && nombreCompleto.trim().length > 0) {
    fuentes.push(nombreCompleto);
  }
  if (Array.isArray(aliasAdicionales)) {
    for (const alias of aliasAdicionales) {
      if (typeof alias === 'string' && alias.trim().length > 0) {
        fuentes.push(alias);
      }
    }
  }

  for (const fuente of fuentes) {
    registrar(fuente, true);
    const tokens = fuente.split(/[\s,.;:/()-]+/);
    for (const token of tokens) {
      registrar(token, false);
    }
  }

  return Array.from(mapaCandidatos.values()).sort((a, b) => b.length - a.length);
}

function construirRegexNombres(candidatos: ReadonlyArray<string>): RegExp | null {
  if (candidatos.length === 0) {
    return null;
  }
  const alternancias = candidatos
    .map(construirPatronInsensible)
    .filter((p) => p.length > 0);
  if (alternancias.length === 0) {
    return null;
  }
  return new RegExp(
    `(?<![\\p{L}\\p{N}_])(?:${alternancias.join('|')})(?![\\p{L}\\p{N}_])`,
    'giu',
  );
}

/**
 * Redacta datos personales (PII) del estudiante antes de enviar texto a servicios externos de IA:
 * correos, documentos explícitos, teléfonos de 7+ dígitos y nombres/alias del menor.
 */
export function sanitizarPiiEstudiante(
  texto: string,
  nombreCompleto?: string | null,
  opciones?: { aliasAdicionales?: ReadonlyArray<string> },
): string {
  if (typeof texto !== 'string' || texto.length === 0) {
    return '';
  }

  let resultado = texto.normalize('NFC');

  // 1. Redactar correos, documentos explícitos y teléfonos antes de sustituir nombres
  resultado = resultado.replace(EMAIL_REGEX, '[correo redactado]');
  resultado = resultado.replace(DOCUMENTO_EXPLICITO_REGEX, '[documento redactado]');
  resultado = resultado.replace(TELEFONO_REGEX, '[teléfono redactado]');

  // 2. Sustituir nombre completo, alias y tokens significativos respetando fronteras Unicode
  const candidatos = extraerCandidatosNombre(
    nombreCompleto,
    opciones?.aliasAdicionales,
  );
  const regexNombres = construirRegexNombres(candidatos);
  if (regexNombres) {
    resultado = resultado.replace(regexNombres, MARCADOR_ESTUDIANTE);
  }

  // 3. Colapsar repeticiones consecutivas del marcador y espacios preservando saltos de línea
  resultado = resultado.replace(REPETICION_MARCADOR_REGEX, MARCADOR_ESTUDIANTE);
  resultado = resultado
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return resultado;
}

/**
 * Indica si un texto aún contiene el nombre completo o alguno de los tokens significativos del estudiante.
 */
export function contieneNombreEstudiante(
  texto: string,
  nombreCompleto?: string | null,
): boolean {
  if (
    typeof texto !== 'string' ||
    texto.length === 0 ||
    typeof nombreCompleto !== 'string' ||
    nombreCompleto.trim().length === 0
  ) {
    return false;
  }

  const candidatos = extraerCandidatosNombre(nombreCompleto);
  const regexNombres = construirRegexNombres(candidatos);
  if (!regexNombres) {
    return false;
  }

  return regexNombres.test(texto.normalize('NFC'));
}
