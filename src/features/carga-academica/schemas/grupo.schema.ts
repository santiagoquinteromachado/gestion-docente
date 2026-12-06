import { z } from 'zod';

export const GrupoSchema = z.object({
  nombre: z
    .string({ error: 'El nombre del grupo es obligatorio.' })
    .trim()
    .min(1, 'El nombre del grupo es obligatorio.')
    .max(50, 'El nombre del grupo no puede superar los 50 caracteres.'),
  anio_lectivo: z
    .number({ error: 'El año lectivo debe ser un número.' })
    .int('El año lectivo debe ser un número entero.')
    .min(2020, 'El año lectivo debe ser igual o mayor a 2020.')
    .max(2100, 'El año lectivo no puede superar 2100.')
    .default(2026),
});

export type GrupoInput = z.infer<typeof GrupoSchema>;
export type GrupoFormInput = z.input<typeof GrupoSchema>;
