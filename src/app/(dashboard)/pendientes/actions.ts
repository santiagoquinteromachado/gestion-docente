'use server';

import { revalidatePath } from 'next/cache';
import type {
  AccionBandejaResultado,
  CategoriaObservacionUI,
} from '@/features/observador/components/types';
import {
  AnularObservacionSchema,
  RevisarObservacionPcSchema,
  SugerirDetalleFormalIaSchema,
} from '@/features/observador/schemas/observacion.schema';
import { createObservadorService } from '@/features/observador/services/observador.service';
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

export async function revisarObservacionPcAction(input: unknown): Promise<
  AccionBandejaResultado<{
    id: string;
    detalle_formal: string | null;
    revisada_en_pc: boolean;
    categoria: CategoriaObservacionUI;
  }>
> {
  const parsed = RevisarObservacionPcSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa el detalle formal de la observación.',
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
    const actualizada = await createObservadorService(
      supabase,
    ).revisarObservacionEnPc(parsed.data);

    revalidatePath('/pendientes');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        id: actualizada.id,
        detalle_formal: actualizada.detalle_formal,
        revisada_en_pc: actualizada.revisada_en_pc,
        categoria: actualizada.categoria,
      },
      message: actualizada.revisada_en_pc
        ? 'Observación formalizada y marcada como revisada.'
        : 'Borrador guardado correctamente.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible guardar la revisión de la observación.',
      ),
    };
  }
}

export async function anularObservacionBandejaAction(input: unknown): Promise<
  AccionBandejaResultado<{
    id: string;
    anulada: boolean;
    motivo_anulacion: string | null;
  }>
> {
  const parsed = AnularObservacionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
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
      parsed.data,
    );

    revalidatePath('/pendientes');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        id: anulada.id,
        anulada: anulada.anulada,
        motivo_anulacion: anulada.motivo_anulacion,
      },
      message: 'Observación anulada correctamente.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible anular la observación.',
      ),
    };
  }
}

export async function sugerirDetalleFormalIaAction(
  input: unknown,
): Promise<AccionBandejaResultado<{ sugerencia: string }>> {
  const parsed = SugerirDetalleFormalIaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los datos de la observación antes de solicitar la sugerencia.',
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
    const data = await createObservadorService(
      supabase,
    ).sugerirDetalleFormalConIa(parsed.data);

    return {
      ok: true,
      data,
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible mejorar la redacción en este momento.',
      ),
    };
  }
}
