import { z } from 'zod';

export const LoginSchema = z.object({
  email: z
    .string({ error: 'El correo electrónico es obligatorio.' })
    .trim()
    .min(1, 'Ingresa tu correo electrónico.')
    .pipe(z.email('Ingresa un correo electrónico válido.')),
  password: z
    .string({ error: 'La contraseña es obligatoria.' })
    .min(6, 'La contraseña debe tener al menos 6 caracteres.'),
});

export type LoginInput = z.infer<typeof LoginSchema>;
