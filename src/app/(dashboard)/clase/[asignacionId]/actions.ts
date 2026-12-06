'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type {
  AccionSalonResultado,
  ObservacionSalonItem,
} from '@/features/asistencia/components/types';
import {
  GuardarPaseListaSchema,
  RegistroAsistenciaSchema,
} from '@/features/asistencia/schemas/asistencia.schema';
import { createAsistenciaService } from '@/features/asistencia/services/asistencia.service';
import {
  AnularObservacionSchema,
  ObservacionSchema,
} from '@/features/observador/schemas/observacion.schema';
import { createObservadorService } from '@/features/observador/services/observador.service';
import { toSafeUserMessage } from '@/shared/errors/DomainError';
import { createClient } from '@/shared/supabase/server';

const AsignacionIdSchema = z.uuid(
  'El identificador de la asignación no es válido.',
);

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

export async function registrarAsistenciaEstudianteAction(
  input: unknown,
): Promise<AccionSalonResultado<null>> {
  const parsed = RegistroAsistenciaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los datos de asistencia del estudiante.',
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
    await createAsistenciaService(supabase).registrarAsistenciaEstudiante(
      parsed.data,
    );
    revalidatePath(`/clase/${parsed.data.asignacion_id}`);
    revalidatePath('/pendientes');
    revalidatePath('/');
    revalidatePath('/');
    return { ok: true, data: null };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible registrar la asistencia. Intenta de nuevo.',
      ),
    };
  }
}

export async function guardarPaseListaAction(
  input: unknown,
): Promise<AccionSalonResultado<{ guardados: number }>> {
  const parsed = GuardarPaseListaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los registros del pase de lista.',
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
    const resultado = await createAsistenciaService(
      supabase,
    ).guardarPaseListaPorExcepcion(parsed.data);

    revalidatePath(`/clase/${parsed.data.asignacion_id}`);
    revalidatePath('/pendientes');
    revalidatePath('/');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        guardados:
          resultado.excepcionesGuardadas.length +
          resultado.revertidosAPresenteIds.length,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible guardar el pase de lista. Intenta de nuevo.',
      ),
    };
  }
}

export async function crearObservacionRapidaAction(
  input: unknown,
): Promise<AccionSalonResultado<ObservacionSalonItem>> {
  const parsed = ObservacionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los datos de la observación.',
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
    const creada = await createObservadorService(
      supabase,
    ).crearObservacionRapida(parsed.data);

    revalidatePath(`/clase/${parsed.data.asignacion_id}`);
    revalidatePath('/pendientes');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        id: creada.id,
        asignacion_id: creada.asignacion_id,
        estudiante_id: creada.estudiante_id,
        fecha: creada.fecha,
        categoria: creada.categoria,
        nota_rapida: creada.nota_rapida,
        anulada: creada.anulada,
        motivo_anulacion: creada.motivo_anulacion,
        created_at: creada.created_at,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible guardar la observación. Intenta de nuevo.',
      ),
    };
  }
}

export async function anularObservacionAction(
  asignacionId: string,
  input: unknown,
): Promise<
  AccionSalonResultado<{
    id: string;
    anulada: boolean;
    motivo_anulacion: string | null;
  }>
> {
  const parsedAsignacion = AsignacionIdSchema.safeParse(asignacionId);
  if (!parsedAsignacion.success) {
    return {
      ok: false,
      error:
        parsedAsignacion.error.issues[0]?.message ??
        'El identificador de la asignación no es válido.',
    };
  }

  const parsedInput = AnularObservacionSchema.safeParse(input);
  if (!parsedInput.success) {
    return {
      ok: false,
      error:
        parsedInput.error.issues[0]?.message ??
        'Indica un motivo válido para anular la observación.',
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
    const anulada = await createObservadorService(supabase).anularObservacion(
      parsedInput.data,
    );

    revalidatePath(`/clase/${parsedAsignacion.data}`);
    revalidatePath('/pendientes');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        id: anulada.id,
        anulada: anulada.anulada,
        motivo_anulacion: anulada.motivo_anulacion,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible anular la observación. Intenta de nuevo.',
      ),
    };
  }
}
