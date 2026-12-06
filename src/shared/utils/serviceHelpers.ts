import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { DomainError } from '@/shared/errors/DomainError';
import type { Database } from '@/shared/supabase/types';
import { esFechaAulaValida } from './fechaAula';

export const FechaAulaSchema = z
  .string({ error: 'La fecha es obligatoria.' })
  .trim()
  .refine(esFechaAulaValida, 'La fecha debe tener formato YYYY-MM-DD válido.');

export function formatZodIssues(error: z.ZodError): string {
  return error.issues.map((issue) => issue.message).join(' ');
}

export function parseOrThrow<TSchema extends z.ZodType>(
  schema: TSchema,
  input: unknown,
): z.infer<TSchema> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new DomainError(
      formatZodIssues(parsed.error),
      'VALIDATION_ERROR',
    );
  }
  return parsed.data;
}

/**
 * Obtiene y valida el identificador del docente autenticado vía `getUser()`.
 */
export async function requireDocenteId(
  supabase: SupabaseClient<Database>,
): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new DomainError(
      'Sesión no válida o expirada. Inicia sesión nuevamente.',
      'UNAUTHORIZED',
    );
  }

  return user.id;
}
