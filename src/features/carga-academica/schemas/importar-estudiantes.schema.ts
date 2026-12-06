import { z } from 'zod';

export const EstudianteImportadoSchema = z.object({
  numero_lista: z
    .number({ error: 'El número de lista debe ser un número.' })
    .int('El número de lista debe ser un número entero.')
    .positive('El número de lista debe ser mayor a cero.'),
  nombre_completo: z
    .string({ error: 'El nombre completo es obligatorio.' })
    .trim()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres.')
    .max(150, 'El nombre completo no puede superar los 150 caracteres.'),
});

export const ListaImportacionSchema = z
  .array(EstudianteImportadoSchema, {
    error: 'La lista de estudiantes debe ser un arreglo.',
  })
  .min(1, 'Debes incluir al menos un estudiante.')
  .superRefine((estudiantes, ctx) => {
    const vistos = new Set<number>();
    estudiantes.forEach((estudiante, index) => {
      if (vistos.has(estudiante.numero_lista)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'numero_lista'],
          message: `El número de lista ${estudiante.numero_lista} está duplicado.`,
        });
      }
      vistos.add(estudiante.numero_lista);
    });
  });

export const ImportarEstudiantesPayloadSchema = z.object({
  grupo_id: z.uuid('El identificador del grupo no es válido.'),
  estudiantes: ListaImportacionSchema,
});

export type EstudianteImportado = z.infer<typeof EstudianteImportadoSchema>;
export type ListaImportacion = z.infer<typeof ListaImportacionSchema>;
export type ImportarEstudiantesPayload = z.infer<
  typeof ImportarEstudiantesPayloadSchema
>;
