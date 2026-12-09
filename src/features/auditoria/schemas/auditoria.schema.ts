import { z } from 'zod';
import { obtenerFechaAulaHoy } from '@/shared/utils/fechaAula';
import { FechaAulaSchema } from '@/shared/utils/serviceHelpers';

export const FiltroAuditoriaSchema = z
  .object({
    fechaInicio: FechaAulaSchema,
    fechaFin: FechaAulaSchema,
    grupoId: z.uuid('El identificador del grupo no es válido.').optional(),
    asignacionId: z
      .uuid('El identificador de la asignación no es válido.')
      .optional(),
    estudianteId: z
      .uuid('El identificador del estudiante no es válido.')
      .optional(),
    busqueda: z
      .string({ error: 'El término de búsqueda debe ser texto.' })
      .trim()
      .max(120, 'La búsqueda no puede superar los 120 caracteres.')
      .default(''),
    incluirAnuladas: z
      .boolean({ error: 'El filtro de observaciones anuladas debe ser booleano.' })
      .default(true),
  })
  .refine((data) => data.fechaInicio <= data.fechaFin, {
    message: 'La fecha inicial no puede ser posterior a la fecha final.',
    path: ['fechaFin'],
  });

export const TipoExportacionCsvSchema = z.enum(
  [
    'ASISTENCIAS',
    'OBSERVACIONES',
    'PLANEACIONES',
    'CALIFICACIONES',
    'CONSOLIDADO',
  ],
  { error: 'El tipo de exportación CSV no es válido.' },
);

export type FiltroAuditoriaInput = z.infer<typeof FiltroAuditoriaSchema>;
export type FiltroAuditoriaFormInput = z.input<typeof FiltroAuditoriaSchema>;
export type TipoExportacionCsv = z.infer<typeof TipoExportacionCsvSchema>;

/**
 * Calcula el rango de fechas por defecto (del primer día del mes actual hasta hoy en America/Bogota).
 */
export function obtenerRangoAuditoriaPorDefecto(now: Date = new Date()): {
  fechaInicio: string;
  fechaFin: string;
} {
  const fechaFin = obtenerFechaAulaHoy(now);
  const [anio, mes] = fechaFin.split('-');
  return {
    fechaInicio: `${anio}-${mes}-01`,
    fechaFin,
  };
}
