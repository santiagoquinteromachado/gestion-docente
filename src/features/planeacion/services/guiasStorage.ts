import { z } from 'zod';
import { DomainError } from '@/shared/errors/DomainError';
import {
  MAX_TAMANO_GUIA_BYTES,
  MIME_TYPES_GUIA_PERMITIDOS,
  type MimeTypeGuiaPermitido,
} from '../schemas/planeacion.schema';

export const SIGNED_URL_TTL_SEGUNDOS = 300;

export const EXTENSION_POR_MIME: Record<MimeTypeGuiaPermitido, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_LONGITUD_NOMBRE_ARCHIVO = 100;
const SEGMENTO_ARCHIVO_REGEX = /^[a-zA-Z0-9._-]+$/;
const SUFIJO_LIMPIO_REGEX = /[^a-zA-Z0-9_-]+/g;
const UuidSchema = z.uuid();

function esMimeTypeGuiaPermitido(mimeType: string): mimeType is MimeTypeGuiaPermitido {
  return (MIME_TYPES_GUIA_PERMITIDOS as readonly string[]).includes(mimeType);
}

/**
 * Normaliza el nombre de un archivo adjunto eliminando tildes, rutas y caracteres inseguros,
 * garantizando una extensión coherente con su MIME type.
 */
export function sanitizarNombreArchivoGuia(
  nombreOriginal: string,
  mimeType: MimeTypeGuiaPermitido,
): string {
  const sinRutas = nombreOriginal.split(/[\\/]/).pop() ?? '';
  const normalizado = sinRutas
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+/, '')
    .replace(/[._-]+$/, '');

  const extensionPorDefecto = EXTENSION_POR_MIME[mimeType];
  const ultimoPunto = normalizado.lastIndexOf('.');
  const tieneExtension = ultimoPunto > 0 && ultimoPunto < normalizado.length - 1;
  const extensionOriginal = tieneExtension
    ? normalizado.slice(ultimoPunto).toLowerCase()
    : '';

  const extensionPermitida =
    mimeType === 'image/jpeg'
      ? extensionOriginal === '.jpg' || extensionOriginal === '.jpeg'
        ? extensionOriginal
        : extensionPorDefecto
      : extensionPorDefecto;

  const baseCruda = tieneExtension
    ? normalizado.slice(0, ultimoPunto)
    : normalizado;

  const baseLimpia = baseCruda
    .replace(/\./g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+/, '')
    .replace(/[._-]+$/, '');

  const maxLongitudBase = MAX_LONGITUD_NOMBRE_ARCHIVO - extensionPermitida.length;
  const baseAcortada = baseLimpia
    .slice(0, maxLongitudBase)
    .replace(/[._-]+$/, '');
  const baseFinal = baseAcortada.length > 0 ? baseAcortada : 'guia';

  return `${baseFinal}${extensionPermitida}`;
}

/**
 * Valida metadatos de un archivo candidato a guía adjunta antes de subirlo a Storage.
 */
export function validarArchivoGuia(archivo: {
  nombre: string;
  mimeType: string;
  tamanoBytes: number;
}): {
  nombre: string;
  mimeType: MimeTypeGuiaPermitido;
  tamanoBytes: number;
} {
  const nombreLimpio =
    typeof archivo?.nombre === 'string' ? archivo.nombre.trim() : '';
  if (nombreLimpio.length === 0) {
    throw new DomainError(
      'El nombre del archivo es obligatorio.',
      'VALIDATION_ERROR',
    );
  }

  if (
    typeof archivo.tamanoBytes !== 'number' ||
    !Number.isInteger(archivo.tamanoBytes) ||
    archivo.tamanoBytes <= 0
  ) {
    throw new DomainError(
      'El archivo está vacío o tiene un tamaño inválido.',
      'VALIDATION_ERROR',
    );
  }

  if (archivo.tamanoBytes > MAX_TAMANO_GUIA_BYTES) {
    throw new DomainError(
      'El archivo supera el tamaño máximo permitido de 4 MB.',
      'VALIDATION_ERROR',
    );
  }

  const mimeLimpio =
    typeof archivo.mimeType === 'string' ? archivo.mimeType.trim() : '';
  if (!esMimeTypeGuiaPermitido(mimeLimpio)) {
    throw new DomainError(
      'Tipo de archivo no permitido. Usa PDF, JPG, PNG o WEBP.',
      'VALIDATION_ERROR',
    );
  }

  return {
    nombre: nombreLimpio.slice(0, 160),
    mimeType: mimeLimpio,
    tamanoBytes: archivo.tamanoBytes,
  };
}

function coincidePrefijoBytes(
  bytes: Uint8Array,
  prefijo: ReadonlyArray<number>,
  offset = 0,
): boolean {
  if (bytes.byteLength < offset + prefijo.length) {
    return false;
  }
  for (let i = 0; i < prefijo.length; i += 1) {
    if (bytes[offset + i] !== prefijo[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Verifica los magic bytes del contenido binario para confirmar correspondencia con el MIME declarado.
 */
export function validarFirmaBinariaGuia(
  bytes: Uint8Array,
  mimeType: MimeTypeGuiaPermitido,
): void {
  let valido = false;

  switch (mimeType) {
    case 'application/pdf':
      // "%PDF-"
      valido = coincidePrefijoBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]);
      break;
    case 'image/jpeg':
      valido = coincidePrefijoBytes(bytes, [0xff, 0xd8, 0xff]);
      break;
    case 'image/png':
      valido = coincidePrefijoBytes(
        bytes,
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      );
      break;
    case 'image/webp':
      // "RIFF....WEBP"
      valido =
        coincidePrefijoBytes(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
        coincidePrefijoBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8);
      break;
  }

  if (!valido) {
    throw new DomainError(
      'El contenido del archivo no coincide con un formato permitido (PDF, JPG, PNG o WEBP).',
      'VALIDATION_ERROR',
    );
  }
}

/**
 * Construye una ruta privada aislada por docente y planeación compatible con `storage_policies.sql`.
 */
export function construirRutaGuiaStorage(
  docenteId: string,
  planeacionId: string,
  nombreOriginal: string,
  mimeType: MimeTypeGuiaPermitido,
  sufijoUnico?: string,
): string {
  if (
    !UuidSchema.safeParse(docenteId).success ||
    !UuidSchema.safeParse(planeacionId).success
  ) {
    throw new DomainError(
      'Los identificadores para almacenar la guía no son válidos.',
      'VALIDATION_ERROR',
    );
  }

  const sufijoLimpio =
    sufijoUnico !== undefined
      ? sufijoUnico.trim().replace(SUFIJO_LIMPIO_REGEX, '')
      : '';
  const sufijo =
    sufijoLimpio.length > 0 ? sufijoLimpio : crypto.randomUUID();

  const nombreSanitizado = sanitizarNombreArchivoGuia(nombreOriginal, mimeType);

  return `${docenteId}/planeaciones/${planeacionId}/${sufijo}-${nombreSanitizado}`;
}

/**
 * Verifica estructuralmente que una ruta del bucket privado `guias` pertenezca al docente
 * (y opcionalmente a una planeación específica) sin traversal ni prefijos inválidos.
 */
export function perteneceRutaGuiaADocente(
  path: string,
  docenteId: string,
  planeacionId?: string,
): boolean {
  if (typeof path !== 'string' || typeof docenteId !== 'string') {
    return false;
  }

  if (!UuidSchema.safeParse(docenteId).success) {
    return false;
  }

  if (planeacionId !== undefined && !UuidSchema.safeParse(planeacionId).success) {
    return false;
  }

  if (
    path.length < 5 ||
    path !== path.trim() ||
    /\s/.test(path) ||
    path.startsWith('/') ||
    path.endsWith('/') ||
    path.includes('..') ||
    path.includes('\\')
  ) {
    return false;
  }

  const segments = path.split('/');
  if (segments.length !== 4 || segments.some((seg) => seg.length === 0)) {
    return false;
  }

  if (segments[0] !== docenteId || segments[1] !== 'planeaciones') {
    return false;
  }

  if (planeacionId !== undefined) {
    if (segments[2] !== planeacionId) {
      return false;
    }
  } else if (!UuidSchema.safeParse(segments[2]).success) {
    return false;
  }

  const archivoSegmento = segments[3];
  if (
    archivoSegmento.startsWith('.') ||
    !SEGMENTO_ARCHIVO_REGEX.test(archivoSegmento)
  ) {
    return false;
  }

  return true;
}

/**
 * Valida la pertenencia de una ruta del bucket `guias` y lanza `FORBIDDEN` si no corresponde.
 */
export function validarPropiedadRutaGuia(
  path: string,
  docenteId: string,
  planeacionId?: string,
): void {
  if (!perteneceRutaGuiaADocente(path, docenteId, planeacionId)) {
    throw new DomainError(
      'No tienes permiso para acceder a esta guía.',
      'FORBIDDEN',
    );
  }
}
