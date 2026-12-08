'use server';

import { revalidatePath } from 'next/cache';
import { ConfiguracionAcademicaSchema } from '@/features/calificaciones/schemas/calificaciones.schema';
import {
  createCalificacionesService,
  type ConfiguracionAcademicaResult,
} from '@/features/calificaciones/services/calificaciones.service';
import { toSafeUserMessage } from '@/shared/errors/DomainError';
import { createClient } from '@/shared/supabase/server';

export type AccionConfiguracionAcademicaResultado =
  | {
      ok: true;
      data: ConfiguracionAcademicaResult;
    }
  | {
      ok: false;
      error: string;
    };

export async function guardarConfiguracionAcademicaAction(
  input: unknown,
): Promise<AccionConfiguracionAcademicaResultado> {
  const parsed = ConfiguracionAcademicaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa la cantidad de periodos y la nota mínima aprobatoria.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const configuracion = await createCalificacionesService(
      supabase,
    ).guardarConfiguracionAcademica(parsed.data);

    revalidatePath('/cuenta');
    revalidatePath('/');

    return {
      ok: true,
      data: configuracion,
    };
  } catch (err) {
    return {
      ok: false,
      error: toSafeUserMessage(
        err,
        'No fue posible guardar la configuración académica.',
      ),
    };
  }
}
