import { z } from 'zod';
import { FechaAulaSchema } from '@/shared/utils/serviceHelpers';

export { FechaAulaSchema };

export const EstadoAsistenciaSchema = z.enum(
  ['PRESENTE', 'AUSENTE', 'TARDANZA', 'EXCUSA'],
  { error: 'El estado de asistencia no es válido.' },
);

const ObservacionExcusaSchema = z
  .string({ error: 'La observación debe ser texto.' })
  .trim()
  .max(500, 'La observación no puede superar los 500 caracteres.')
  .nullish();

export const RegistroAsistenciaSchema = z.object({
  asignacion_id: z.uuid('El identificador de la asignación no es válido.'),
  estudiante_id: z.uuid('El identificador del estudiante no es válido.'),
  fecha: FechaAulaSchema,
  estado: EstadoAsistenciaSchema,
  observacion_excusa: ObservacionExcusaSchema,
});

export const RegistroAsistenciaItemSchema = z.object({
  estudiante_id: z.uuid('El identificador del estudiante no es válido.'),
  estado: EstadoAsistenciaSchema,
  observacion_excusa: ObservacionExcusaSchema,
});

export const GuardarPaseListaSchema = z.object({
  asignacion_id: z.uuid('El identificador de la asignación no es válido.'),
  fecha: FechaAulaSchema,
  registros: z
    .array(RegistroAsistenciaItemSchema, {
      error: 'La lista de registros debe ser un arreglo.',
    })
    .superRefine((registros, ctx) => {
      const vistos = new Set<string>();
      registros.forEach((registro, index) => {
        if (vistos.has(registro.estudiante_id)) {
          ctx.addIssue({
            code: 'custom',
            path: [index, 'estudiante_id'],
            message:
              'No puede haber estudiantes duplicados en el pase de lista.',
          });
        }
        vistos.add(registro.estudiante_id);
      });
    }),
});

export type EstadoAsistenciaInput = z.infer<typeof EstadoAsistenciaSchema>;
export type RegistroAsistenciaInput = z.infer<typeof RegistroAsistenciaSchema>;
export type RegistroAsistenciaItemInput = z.infer<
  typeof RegistroAsistenciaItemSchema
>;
export type GuardarPaseListaInput = z.infer<typeof GuardarPaseListaSchema>;
