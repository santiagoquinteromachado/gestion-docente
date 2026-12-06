'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type {
  AccionResultado,
  CargaAcademicaItem,
  EstudianteItem,
  GrupoItem,
} from '@/features/carga-academica/components/types';
import {
  CambiarEstadoCargaSchema,
  CargaAcademicaSchema,
} from '@/features/carga-academica/schemas/carga.schema';
import { GrupoSchema } from '@/features/carga-academica/schemas/grupo.schema';
import { ImportarEstudiantesPayloadSchema } from '@/features/carga-academica/schemas/importar-estudiantes.schema';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
import { createClient } from '@/shared/supabase/server';

const GrupoIdSchema = z.uuid('El identificador del grupo no es válido.');

function formatearError(error: unknown, fallback: string): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === '23505'
  ) {
    return 'Ya existe un registro igual en tu cuenta.';
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}

async function getServicioAutenticado() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return createCargaAcademicaService(supabase);
}

export async function crearGrupoAction(
  input: unknown,
): Promise<AccionResultado<GrupoItem>> {
  const parsed = GrupoSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? 'Revisa los datos del grupo.',
    };
  }

  const servicio = await getServicioAutenticado();
  if (!servicio) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const grupo = await servicio.crearGrupo(parsed.data);
    revalidatePath('/');
    revalidatePath('/gestion');
    revalidatePath('/cuenta');
    return { ok: true, data: grupo };
  } catch (error) {
    return {
      ok: false,
      error: formatearError(
        error,
        'No fue posible crear el grupo. Intenta de nuevo.',
      ),
    };
  }
}

export async function crearCargaAction(
  input: unknown,
): Promise<AccionResultado<CargaAcademicaItem>> {
  const parsed = CargaAcademicaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? 'Revisa los datos de la materia.',
    };
  }

  const servicio = await getServicioAutenticado();
  if (!servicio) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const carga = await servicio.crearCargaAcademica(parsed.data);
    revalidatePath('/');
    revalidatePath('/gestion');
    revalidatePath('/cuenta');
    return { ok: true, data: carga };
  } catch (error) {
    return {
      ok: false,
      error: formatearError(
        error,
        'No fue posible crear la materia. Intenta de nuevo.',
      ),
    };
  }
}

export async function cambiarEstadoCargaAction(
  input: unknown,
): Promise<AccionResultado<CargaAcademicaItem>> {
  const parsed = CambiarEstadoCargaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Datos inválidos para actualizar la materia.',
    };
  }

  const servicio = await getServicioAutenticado();
  if (!servicio) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const carga = await servicio.cambiarEstadoCarga(parsed.data);
    revalidatePath('/');
    revalidatePath('/gestion');
    revalidatePath('/cuenta');
    return { ok: true, data: carga };
  } catch (error) {
    return {
      ok: false,
      error: formatearError(
        error,
        'No fue posible actualizar el estado de la materia.',
      ),
    };
  }
}

export async function importarEstudiantesAction(
  input: unknown,
): Promise<AccionResultado<EstudianteItem[]>> {
  const parsed = ImportarEstudiantesPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa la lista de estudiantes antes de importar.',
    };
  }

  const servicio = await getServicioAutenticado();
  if (!servicio) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const estudiantes = await servicio.importarEstudiantes(parsed.data);
    revalidatePath('/');
    revalidatePath('/gestion');
    revalidatePath('/cuenta');
    return { ok: true, data: estudiantes };
  } catch (error) {
    return {
      ok: false,
      error: formatearError(
        error,
        'No fue posible importar la lista de estudiantes.',
      ),
    };
  }
}

export async function obtenerEstudiantesGrupoAction(
  grupoId: unknown,
): Promise<AccionResultado<EstudianteItem[]>> {
  const parsed = GrupoIdSchema.safeParse(grupoId);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'El identificador del grupo no es válido.',
    };
  }

  const servicio = await getServicioAutenticado();
  if (!servicio) {
    return {
      ok: false,
      error: 'Tu sesión expiró. Inicia sesión nuevamente.',
    };
  }

  try {
    const estudiantes = await servicio.listarEstudiantesDeGrupo(parsed.data);
    return { ok: true, data: estudiantes };
  } catch (error) {
    return {
      ok: false,
      error: formatearError(
        error,
        'No fue posible consultar los estudiantes del grupo.',
      ),
    };
  }
}
