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

export const RevisarObservacionPcSchema = z.object({
  id: z.uuid('El identificador de la observación no es válido.'),
  detalle_formal: z
    .string({ error: 'El detalle formal es obligatorio.' })
    .trim()
    .min(10, 'El detalle formal debe tener al menos 10 caracteres.')
    .max(2000, 'El detalle formal no puede superar los 2000 caracteres.'),
  revisada_en_pc: z
    .boolean({ error: 'El estado de revisión debe ser booleano.' })
    .default(true),
  categoria: CategoriaObservacionSchema.optional(),
});

export const FiltroBandejaObservacionesSchema = z.object({
  asignacion_id: z
    .uuid('El identificador de la asignación no es válido.')
    .optional(),
  solo_pendientes: z
    .boolean({ error: 'El filtro de pendientes debe ser booleano.' })
    .default(true),
});

export const SugerirDetalleFormalIaSchema = z.object({
  id: z.uuid('El identificador de la observación no es válido.'),
  categoria: CategoriaObservacionSchema.optional(),
  borrador_actual: z
    .string({ error: 'El borrador actual debe ser texto.' })
    .trim()
    .max(2000, 'El detalle formal no puede superar los 2000 caracteres.')
    .optional(),
});

export type CategoriaObservacionInput = z.infer<
  typeof CategoriaObservacionSchema
>;
export type ObservacionInput = z.infer<typeof ObservacionSchema>;
export type AnularObservacionInput = z.infer<typeof AnularObservacionSchema>;
export type RevisarObservacionPcInput = z.infer<
  typeof RevisarObservacionPcSchema
>;
export type RevisarObservacionPcFormInput = z.input<
  typeof RevisarObservacionPcSchema
>;
export type FiltroBandejaObservacionesInput = z.infer<
  typeof FiltroBandejaObservacionesSchema
>;
export type SugerirDetalleFormalIaInput = z.infer<
  typeof SugerirDetalleFormalIaSchema
>;
