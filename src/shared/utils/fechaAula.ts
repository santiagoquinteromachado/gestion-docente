export const AULA_TIMEZONE = 'America/Bogota';

const FECHA_AULA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Obtiene la fecha operativa del aula en formato YYYY-MM-DD según la zona horaria indicada.
 */
export function obtenerFechaAulaHoy(
  now: Date = new Date(),
  timeZone: string = AULA_TIMEZONE,
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error('No fue posible determinar la fecha operativa del aula.');
  }

  return `${year}-${month}-${day}`;
}

/**
 * Valida que una fecha tenga formato YYYY-MM-DD y corresponda a un día real del calendario.
 */
export function esFechaAulaValida(fecha: string): boolean {
  if (!FECHA_AULA_REGEX.test(fecha)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = fecha.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Formatea una fecha YYYY-MM-DD a texto legible en español evitando desfases de zona horaria.
 */
export function formatearFechaAulaLegible(
  fecha: string,
  timeZone: string = AULA_TIMEZONE,
): string {
  if (!esFechaAulaValida(fecha)) {
    throw new Error('La fecha debe tener formato YYYY-MM-DD válido.');
  }

  const fechaNeutra = new Date(`${fecha}T12:00:00Z`);

  return new Intl.DateTimeFormat('es-CO', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(fechaNeutra);
}
