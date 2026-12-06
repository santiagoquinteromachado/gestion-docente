import { z } from 'zod';
import type { Json } from '@/shared/supabase/types';
import { FechaAulaSchema } from '@/shared/utils/serviceHelpers';

export const RecursoPlaneacionSchema = z.object({
  titulo: z
    .string({ error: 'El título del recurso es obligatorio.' })
    .trim()
    .min(1, 'El título del recurso es obligatorio.')
    .max(120, 'El título del recurso no puede superar los 120 caracteres.'),
  url: z
    .url({
      protocol: /^https?$/,
      error: 'Ingresa una URL válida (ej. https://...).',
    })
    .trim()
    .max(500, 'La URL no puede superar los 500 caracteres.'),
});

export const CrearPlaneacionSchema = z.object({
  asignacion_id: z.uuid('El identificador de la asignación no es válido.'),
  fecha_clase: FechaAulaSchema,
  tema: z
    .string({ error: 'El tema de la clase es obligatorio.' })
    .trim()
    .min(3, 'El tema debe tener al menos 3 caracteres.')
    .max(200, 'El tema no puede superar los 200 caracteres.'),
  objetivo_pedagogico: z
    .string({ error: 'El objetivo pedagógico debe ser texto.' })
    .trim()
    .max(2000, 'El objetivo pedagógico no puede superar los 2000 caracteres.')
    .nullish(),
  recursos_urls: z
    .array(RecursoPlaneacionSchema, {
      error: 'Los recursos deben ser una lista válida.',
    })
    .max(10, 'Puedes adjuntar máximo 10 recursos por clase.')
    .default([]),
  ejecutada: z
    .boolean({ error: 'El estado de ejecución debe ser booleano.' })
    .default(false),
});

export const ActualizarPlaneacionSchema = CrearPlaneacionSchema.extend({
  id: z.uuid('El identificador de la planeación no es válido.'),
});

export const CambiarEjecucionPlaneacionSchema = z.object({
  id: z.uuid('El identificador de la planeación no es válido.'),
  ejecutada: z.boolean({
    error: 'El estado de ejecución debe ser booleano.',
  }),
});

export const EliminarPlaneacionSchema = z.object({
  id: z.uuid('El identificador de la planeación no es válido.'),
});

export type RecursoPlaneacion = z.infer<typeof RecursoPlaneacionSchema>;
export type CrearPlaneacionInput = z.infer<typeof CrearPlaneacionSchema>;
export type CrearPlaneacionFormInput = z.input<typeof CrearPlaneacionSchema>;
export type ActualizarPlaneacionInput = z.infer<
  typeof ActualizarPlaneacionSchema
>;
export type ActualizarPlaneacionFormInput = z.input<
  typeof ActualizarPlaneacionSchema
>;
export type CambiarEjecucionPlaneacionInput = z.infer<
  typeof CambiarEjecucionPlaneacionSchema
>;
export type EliminarPlaneacionInput = z.infer<typeof EliminarPlaneacionSchema>;

/**
 * Extrae y valida los recursos JSONB almacenados en `planeaciones.recursos_urls`.
 */
export function normalizarRecursosUrls(raw: Json): RecursoPlaneacion[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const recursos: RecursoPlaneacion[] = [];
  for (const item of raw) {
    const parsed = RecursoPlaneacionSchema.safeParse(item);
    if (parsed.success) {
      recursos.push(parsed.data);
    }
  }

  return recursos;
}
