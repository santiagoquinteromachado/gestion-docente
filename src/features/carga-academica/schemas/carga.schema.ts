import { z } from 'zod';

const COLOR_HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const CargaAcademicaSchema = z.object({
  grupo_id: z.uuid('El identificador del grupo no es válido.'),
  materia: z
    .string({ error: 'El nombre de la materia es obligatorio.' })
    .trim()
    .min(2, 'El nombre de la materia debe tener al menos 2 caracteres.')
    .max(100, 'El nombre de la materia no puede superar los 100 caracteres.'),
  color_hex: z
    .string({ error: 'El color debe ser un texto hexadecimal.' })
    .trim()
    .regex(COLOR_HEX_REGEX, 'El color debe tener formato hexadecimal (#RRGGBB).')
    .default('#3B82F6'),
});

export const CambiarEstadoCargaSchema = z.object({
  id: z.uuid('El identificador de la materia no es válido.'),
  activa: z.boolean({ error: 'El estado de la materia debe ser booleano.' }),
});

export type CargaAcademicaInput = z.infer<typeof CargaAcademicaSchema>;
export type CargaAcademicaFormInput = z.input<typeof CargaAcademicaSchema>;
export type CambiarEstadoCargaInput = z.infer<typeof CambiarEstadoCargaSchema>;
