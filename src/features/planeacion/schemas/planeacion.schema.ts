import { z } from 'zod';
import type { Json } from '@/shared/supabase/types';
import { FechaAulaSchema } from '@/shared/utils/serviceHelpers';

export const BUCKET_GUIAS = 'guias' as const;
export const MAX_TAMANO_GUIA_BYTES = 4 * 1024 * 1024;
export const MIME_TYPES_GUIA_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type MimeTypeGuiaPermitido = (typeof MIME_TYPES_GUIA_PERMITIDOS)[number];

const RUTA_GUIA_STORAGE_REGEX =
  /^[0-9a-f-]{36}\/planeaciones\/[0-9a-f-]{36}\/[a-zA-Z0-9._-]+$/i;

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

export const RecursoUrlStringSchema = z
  .url({
    protocol: /^https?$/,
    error: 'Ingresa una URL válida (ej. https://...).',
  })
  .trim()
  .max(500, 'La URL no puede superar los 500 caracteres.');

export const RecursoStorageGuiaSchema = z.object({
  tipo: z.literal('storage'),
  bucket: z.literal(BUCKET_GUIAS),
  path: z
    .string({ error: 'La ruta de la guía es obligatoria.' })
    .trim()
    .min(5, 'La ruta de la guía no es válida.')
    .max(500, 'La ruta de la guía no puede superar los 500 caracteres.')
    .refine(
      (val) => !val.startsWith('/') && !val.includes('..') && !val.includes('\\'),
      'La ruta de la guía contiene segmentos inválidos.',
    )
    .regex(
      RUTA_GUIA_STORAGE_REGEX,
      'La ruta de la guía no cumple el formato del almacenamiento privado.',
    ),
  nombre: z
    .string({ error: 'El nombre del archivo es obligatorio.' })
    .trim()
    .min(1, 'El nombre del archivo es obligatorio.')
    .max(160, 'El nombre del archivo no puede superar los 160 caracteres.'),
  mimeType: z.enum(MIME_TYPES_GUIA_PERMITIDOS, {
    error: 'Tipo de archivo no permitido. Usa PDF, JPG, PNG o WEBP.',
  }),
  tamanoBytes: z
    .number({ error: 'El tamaño del archivo es obligatorio.' })
    .int('El tamaño del archivo debe ser un número entero.')
    .positive('El tamaño del archivo debe ser mayor a 0 bytes.')
    .max(
      MAX_TAMANO_GUIA_BYTES,
      'El archivo supera el tamaño máximo permitido de 4 MB.',
    ),
});

export const RecursoPlaneacionEntradaSchema = z.union([
  RecursoPlaneacionSchema,
  RecursoStorageGuiaSchema,
  RecursoUrlStringSchema,
]);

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
  justificacion_ia: z
    .string({ error: 'La justificación pedagógica debe ser texto.' })
    .trim()
    .max(2500, 'La justificación pedagógica no puede superar los 2500 caracteres.')
    .nullish(),
  recursos_urls: z
    .array(RecursoPlaneacionEntradaSchema, {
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

export const ObtenerUrlFirmadaGuiaSchema = z.object({
  planeacionId: z.uuid('El identificador de la planeación no es válido.'),
  path: z
    .string({ error: 'La ruta de la guía es obligatoria.' })
    .trim()
    .min(5, 'La ruta de la guía no es válida.')
    .max(500, 'La ruta de la guía no puede superar los 500 caracteres.'),
});

export const EliminarGuiaPlaneacionSchema = z.object({
  planeacionId: z.uuid('El identificador de la planeación no es válido.'),
  path: z
    .string({ error: 'La ruta de la guía es obligatoria.' })
    .trim()
    .min(5, 'La ruta de la guía no es válida.')
    .max(500, 'La ruta de la guía no puede superar los 500 caracteres.'),
});

export const GenerarJustificacionIaSchema = z.object({
  asignacion_id: z.uuid('El identificador de la asignación no es válido.'),
  tema: z
    .string({ error: 'El tema de la clase es obligatorio.' })
    .trim()
    .min(
      3,
      'Escribe un tema de al menos 3 caracteres antes de generar la justificación.',
    )
    .max(200, 'El tema no puede superar los 200 caracteres.'),
  objetivo_pedagogico: z
    .string({ error: 'El objetivo pedagógico debe ser texto.' })
    .trim()
    .max(2000, 'El objetivo pedagógico no puede superar los 2000 caracteres.')
    .nullish(),
});

export type RecursoPlaneacion = z.infer<typeof RecursoPlaneacionSchema>;
export type RecursoEnlacePlaneacion = RecursoPlaneacion;
export type RecursoStorageGuia = z.infer<typeof RecursoStorageGuiaSchema>;
export type RecursoPlaneacionMixto = z.infer<
  typeof RecursoPlaneacionEntradaSchema
>;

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
export type ObtenerUrlFirmadaGuiaInput = z.infer<
  typeof ObtenerUrlFirmadaGuiaSchema
>;
export type EliminarGuiaPlaneacionInput = z.infer<
  typeof EliminarGuiaPlaneacionSchema
>;
export type GenerarJustificacionIaInput = z.infer<
  typeof GenerarJustificacionIaSchema
>;

export function esRecursoStorageGuia(
  recurso: RecursoPlaneacionMixto,
): recurso is RecursoStorageGuia {
  return (
    typeof recurso === 'object' &&
    recurso !== null &&
    'tipo' in recurso &&
    recurso.tipo === 'storage'
  );
}

export function esRecursoEnlaceObjeto(
  recurso: RecursoPlaneacionMixto,
): recurso is RecursoEnlacePlaneacion {
  return (
    typeof recurso === 'object' &&
    recurso !== null &&
    'titulo' in recurso &&
    'url' in recurso
  );
}

export function esRecursoUrlString(
  recurso: RecursoPlaneacionMixto,
): recurso is string {
  return typeof recurso === 'string';
}

/**
 * Extrae y valida los recursos JSONB almacenados en `planeaciones.recursos_urls`.
 */
export function normalizarRecursosUrls(raw: Json): RecursoPlaneacionMixto[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const recursos: RecursoPlaneacionMixto[] = [];
  for (const item of raw) {
    const parsed = RecursoPlaneacionEntradaSchema.safeParse(item);
    if (parsed.success) {
      recursos.push(parsed.data);
    }
  }

  return recursos;
}
