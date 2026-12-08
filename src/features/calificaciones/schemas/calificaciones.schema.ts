import { z } from 'zod';
import { FechaAulaSchema } from '@/shared/utils/serviceHelpers';

export const CANTIDAD_PERIODOS_DEFAULT = 3 as const;
export const NOTA_APROBATORIA_DEFAULT = 3.0;
export const NOTA_MINIMA = 1.0;
export const NOTA_MAXIMA = 5.0;

export const CantidadPeriodosSchema = z.union(
  [z.literal(3), z.literal(4)],
  { error: 'La cantidad de periodos debe ser 3 o 4.' },
);

export const PeriodoNumeroSchema = z
  .number({ error: 'El periodo debe ser un número válido.' })
  .int('El periodo debe ser un número entero.')
  .min(1, 'El periodo mínimo es 1.')
  .max(4, 'El periodo máximo es 4.');

export const NotaSchema = z
  .number({ error: 'La nota debe ser un número entre 1.0 y 5.0.' })
  .finite('La nota debe ser un número válido.')
  .min(NOTA_MINIMA, 'La nota mínima permitida es 1.0.')
  .max(NOTA_MAXIMA, 'La nota máxima permitida es 5.0.')
  .refine(
    (v) => Math.abs(Math.round(v * 10) - v * 10) < 1e-6,
    'La nota debe tener máximo 1 decimal.',
  );

export const PorcentajeActividadSchema = z
  .number({ error: 'El porcentaje debe ser un número válido.' })
  .finite('El porcentaje debe ser un número válido.')
  .min(0.01, 'El porcentaje debe ser mayor a 0%.')
  .max(100, 'El porcentaje no puede superar el 100%.')
  .refine(
    (v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6,
    'El porcentaje debe tener máximo 2 decimales.',
  );

export const ConfiguracionAcademicaSchema = z.object({
  cantidad_periodos: CantidadPeriodosSchema,
  nota_aprobatoria: NotaSchema.default(NOTA_APROBATORIA_DEFAULT),
});

const NombreActividadSchema = z
  .string({ error: 'El nombre de la actividad es obligatorio.' })
  .trim()
  .min(2, 'El nombre de la actividad debe tener al menos 2 caracteres.')
  .max(120, 'El nombre de la actividad no puede superar los 120 caracteres.');

export const CrearActividadSchema = z.object({
  asignacion_id: z.uuid('El identificador de la asignación no es válido.'),
  periodo: PeriodoNumeroSchema,
  nombre: NombreActividadSchema,
  porcentaje: PorcentajeActividadSchema,
  fecha: FechaAulaSchema,
});

export const ActualizarActividadSchema = z.object({
  id: z.uuid('El identificador de la actividad no es válido.'),
  periodo: PeriodoNumeroSchema,
  nombre: NombreActividadSchema,
  porcentaje: PorcentajeActividadSchema,
  fecha: FechaAulaSchema,
});

export const EliminarActividadSchema = z.object({
  id: z.uuid('El identificador de la actividad no es válido.'),
});

export const RegistrarCalificacionSchema = z.object({
  actividad_id: z.uuid('El identificador de la actividad no es válido.'),
  estudiante_id: z.uuid('El identificador del estudiante no es válido.'),
  nota: NotaSchema,
});

export const CalificacionLoteItemSchema = z.object({
  estudiante_id: z.uuid('El identificador del estudiante no es válido.'),
  nota: NotaSchema,
});

export const RegistrarCalificacionesLoteSchema = z.object({
  actividad_id: z.uuid('El identificador de la actividad no es válido.'),
  calificaciones: z
    .array(CalificacionLoteItemSchema, {
      error: 'Debes enviar una lista válida de calificaciones.',
    })
    .min(1, 'Debes registrar al menos una calificación.')
    .max(100, 'No puedes registrar más de 100 calificaciones por lote.'),
});

export const EliminarCalificacionSchema = z.object({
  actividad_id: z.uuid('El identificador de la actividad no es válido.'),
  estudiante_id: z.uuid('El identificador del estudiante no es válido.'),
});

export const ConsultarPlanillaPeriodoSchema = z.object({
  asignacion_id: z.uuid('El identificador de la asignación no es válido.'),
  periodo: PeriodoNumeroSchema,
});

export type CantidadPeriodos = z.infer<typeof CantidadPeriodosSchema>;
export type PeriodoNumero = z.infer<typeof PeriodoNumeroSchema>;
export type ConfiguracionAcademicaInput = z.infer<
  typeof ConfiguracionAcademicaSchema
>;
export type CrearActividadInput = z.infer<typeof CrearActividadSchema>;
export type ActualizarActividadInput = z.infer<typeof ActualizarActividadSchema>;
export type EliminarActividadInput = z.infer<typeof EliminarActividadSchema>;
export type RegistrarCalificacionInput = z.infer<
  typeof RegistrarCalificacionSchema
>;
export type CalificacionLoteItemInput = z.infer<
  typeof CalificacionLoteItemSchema
>;
export type RegistrarCalificacionesLoteInput = z.infer<
  typeof RegistrarCalificacionesLoteSchema
>;
export type EliminarCalificacionInput = z.infer<
  typeof EliminarCalificacionSchema
>;
export type ConsultarPlanillaPeriodoInput = z.infer<
  typeof ConsultarPlanillaPeriodoSchema
>;
