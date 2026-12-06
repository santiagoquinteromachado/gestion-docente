import { z } from 'zod';
import { FechaAulaSchema } from '@/shared/utils/serviceHelpers';

export const CategoriaObservacionSchema = z.enum(
  ['TAREA', 'CONVIVENCIA', 'PARTICIPACION', 'ACADEMICO', 'OTRO'],
  { error: 'La categoría de observación no es válida.' },
);

export const ObservacionSchema = z.object({
  id: z.uuid('El identificador de la observación no es válido.').optional(),
  asignacion_id: z.uuid('El identificador de la asignación no es válido.'),
  estudiante_id: z.uuid('El identificador del estudiante no es válido.'),
  fecha: FechaAulaSchema,
  categoria: CategoriaObservacionSchema,
  nota_rapida: z
    .string({ error: 'La nota es obligatoria.' })
    .trim()
    .min(5, 'La nota debe tener al menos 5 caracteres.')
    .max(1000, 'La nota no puede superar los 1000 caracteres.'),
});

export const AnularObservacionSchema = z.object({
  id: z.uuid('El identificador de la observación no es válido.'),
  motivo_anulacion: z
    .string({ error: 'El motivo de anulación es obligatorio.' })
    .trim()
    .min(3, 'Indica el motivo de anulación (mínimo 3 caracteres).')
    .max(300, 'El motivo no puede superar los 300 caracteres.'),
});

export type CategoriaObservacionInput = z.infer<
  typeof CategoriaObservacionSchema
>;
export type ObservacionInput = z.infer<typeof ObservacionSchema>;
export type AnularObservacionInput = z.infer<typeof AnularObservacionSchema>;
