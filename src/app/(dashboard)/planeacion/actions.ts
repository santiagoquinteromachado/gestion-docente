'use server';

import { revalidatePath } from 'next/cache';
import type {
  AccionPlaneacionResultado,
  PlaneacionGuardadaData,
} from '@/features/planeacion/components/types';
import {
  ActualizarPlaneacionSchema,
  CambiarEjecucionPlaneacionSchema,
  CrearPlaneacionSchema,
  EliminarPlaneacionSchema,
  normalizarRecursosUrls,
} from '@/features/planeacion/schemas/planeacion.schema';
import { createPlaneacionService } from '@/features/planeacion/services/planeacion.service';
import { toSafeUserMessage } from '@/shared/errors/DomainError';
import { createClient } from '@/shared/supabase/server';

async function getClienteAutenticado() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return supabase;
}

export async function crearPlaneacionAction(
  input: unknown,
): Promise<AccionPlaneacionResultado<PlaneacionGuardadaData>> {
  const parsed = CrearPlaneacionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los datos de la planeación.',
    };
  }

  const supabase = await getClienteAutenticado();
  if (!supabase) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const creada = await createPlaneacionService(supabase).crearPlaneacion(
      parsed.data,
    );
    revalidatePath('/planeacion');

    return {
      ok: true,
      data: {
        id: creada.id,
        asignacion_id: creada.asignacion_id,
        fecha_clase: creada.fecha_clase,
        tema: creada.tema,
        objetivo_pedagogico: creada.objetivo_pedagogico,
        recursos_urls: normalizarRecursosUrls(creada.recursos_urls),
        ejecutada: creada.ejecutada,
        created_at: creada.created_at,
      },
      message: 'Planeación creada correctamente.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible crear la planeación. Intenta de nuevo.',
      ),
    };
  }
}

export async function actualizarPlaneacionAction(
  input: unknown,
): Promise<AccionPlaneacionResultado<PlaneacionGuardadaData>> {
  const parsed = ActualizarPlaneacionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los datos de la planeación.',
    };
  }

  const supabase = await getClienteAutenticado();
  if (!supabase) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const actualizada = await createPlaneacionService(
      supabase,
    ).actualizarPlaneacion(parsed.data);
    revalidatePath('/planeacion');

    return {
      ok: true,
      data: {
        id: actualizada.id,
        asignacion_id: actualizada.asignacion_id,
        fecha_clase: actualizada.fecha_clase,
        tema: actualizada.tema,
        objetivo_pedagogico: actualizada.objetivo_pedagogico,
        recursos_urls: normalizarRecursosUrls(actualizada.recursos_urls),
        ejecutada: actualizada.ejecutada,
        created_at: actualizada.created_at,
      },
      message: 'Planeación actualizada correctamente.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible actualizar la planeación. Intenta de nuevo.',
      ),
    };
  }
}

export async function cambiarEjecucionPlaneacionAction(
  input: unknown,
): Promise<AccionPlaneacionResultado<{ id: string; ejecutada: boolean }>> {
  const parsed = CambiarEjecucionPlaneacionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Datos inválidos para cambiar el estado de la planeación.',
    };
  }

  const supabase = await getClienteAutenticado();
  if (!supabase) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const actualizada = await createPlaneacionService(
      supabase,
    ).cambiarEjecucionPlaneacion(parsed.data);
    revalidatePath('/planeacion');

    return {
      ok: true,
      data: {
        id: actualizada.id,
        ejecutada: actualizada.ejecutada,
      },
      message: actualizada.ejecutada
        ? 'Planeación marcada como ejecutada.'
        : 'Planeación marcada como pendiente.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible actualizar el estado de ejecución.',
      ),
    };
  }
}

export async function eliminarPlaneacionAction(
  input: unknown,
): Promise<AccionPlaneacionResultado<{ id: string }>> {
  const parsed = EliminarPlaneacionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Identificador inválido para eliminar la planeación.',
    };
  }

  const supabase = await getClienteAutenticado();
  if (!supabase) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    await createPlaneacionService(supabase).eliminarPlaneacion(parsed.data);
    revalidatePath('/planeacion');

    return {
      ok: true,
      data: { id: parsed.data.id },
      message: 'Planeación eliminada correctamente.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible eliminar la planeación. Intenta de nuevo.',
      ),
    };
  }
}
