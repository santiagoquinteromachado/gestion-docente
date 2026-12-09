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
import type {
  AccionCalificacionesResultado,
  ActividadEvaluativaDTO,
  CalificacionDTO,
  PlanillaPeriodoDTO,
} from '@/features/calificaciones/components/types';
import {
  ActualizarActividadSchema,
  ConsultarPlanillaPeriodoSchema,
  CrearActividadSchema,
  EliminarActividadSchema,
  EliminarCalificacionSchema,
  RegistrarCalificacionSchema,
  RegistrarCalificacionesLoteSchema,
} from '@/features/calificaciones/schemas/calificaciones.schema';
import { createCalificacionesService } from '@/features/calificaciones/services/calificaciones.service';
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

function extraerAsignacionIdOpcional(input: unknown): string | null {
  if (typeof input !== 'object' || input === null || !('asignacion_id' in input)) {
    return null;
  }
  const parsed = AsignacionIdSchema.safeParse(
    (input as { asignacion_id?: unknown }).asignacion_id,
  );
  return parsed.success ? parsed.data : null;
}

function revalidarRutasCalificaciones(asignacionId: string | null) {
  if (asignacionId) {
    revalidatePath(`/clase/${asignacionId}`);
  }
  revalidatePath('/');
}

export async function obtenerPlanillaPeriodoAction(
  input: unknown,
): Promise<AccionCalificacionesResultado<PlanillaPeriodoDTO>> {
  const parsed = ConsultarPlanillaPeriodoSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa el periodo o la materia seleccionada.',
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
    const planilla = await createCalificacionesService(
      supabase,
    ).obtenerPlanillaPeriodo(parsed.data.asignacion_id, parsed.data.periodo);

    return {
      ok: true,
      data: {
        configuracion: planilla.configuracion,
        asignacionId: planilla.carga.id,
        materia: planilla.carga.materia,
        grupoNombre: planilla.carga.grupo?.nombre ?? 'Sin grupo',
        periodo: planilla.periodo,
        estudiantes: planilla.estudiantes.map((est) => ({
          id: est.id,
          numero_lista: est.numero_lista,
          nombre_completo: est.nombre_completo,
        })),
        actividades: planilla.actividades.map((act) => ({
          id: act.id,
          asignacion_id: act.asignacion_id,
          periodo: act.periodo,
          nombre: act.nombre,
          porcentaje: act.porcentaje,
          fecha: act.fecha,
          created_at: act.created_at,
        })),
        calificaciones: planilla.calificaciones.map((cal) => ({
          id: cal.id,
          actividad_id: cal.actividad_id,
          estudiante_id: cal.estudiante_id,
          nota: cal.nota,
          updated_at: cal.updated_at,
        })),
        resumen: planilla.resumen,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible cargar la planilla de calificaciones.',
      ),
    };
  }
}

export async function crearActividadEvaluativaAction(
  input: unknown,
): Promise<AccionCalificacionesResultado<ActividadEvaluativaDTO>> {
  const parsed = CrearActividadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los datos de la actividad evaluativa.',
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
    const creada = await createCalificacionesService(
      supabase,
    ).crearActividadEvaluativa(parsed.data);

    revalidarRutasCalificaciones(creada.asignacion_id);

    return {
      ok: true,
      data: {
        id: creada.id,
        asignacion_id: creada.asignacion_id,
        periodo: creada.periodo,
        nombre: creada.nombre,
        porcentaje: creada.porcentaje,
        fecha: creada.fecha,
        created_at: creada.created_at,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible crear la actividad evaluativa.',
      ),
    };
  }
}

export async function actualizarActividadEvaluativaAction(
  input: unknown,
): Promise<AccionCalificacionesResultado<ActividadEvaluativaDTO>> {
  const parsed = ActualizarActividadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los datos de la actividad evaluativa.',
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
    const actualizada = await createCalificacionesService(
      supabase,
    ).actualizarActividadEvaluativa(parsed.data);

    revalidarRutasCalificaciones(actualizada.asignacion_id);

    return {
      ok: true,
      data: {
        id: actualizada.id,
        asignacion_id: actualizada.asignacion_id,
        periodo: actualizada.periodo,
        nombre: actualizada.nombre,
        porcentaje: actualizada.porcentaje,
        fecha: actualizada.fecha,
        created_at: actualizada.created_at,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible actualizar la actividad evaluativa.',
      ),
    };
  }
}

export async function eliminarActividadEvaluativaAction(
  input: unknown,
): Promise<AccionCalificacionesResultado<null>> {
  const parsed = EliminarActividadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'El identificador de la actividad no es válido.',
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
    await createCalificacionesService(supabase).eliminarActividadEvaluativa(
      parsed.data,
    );

    revalidarRutasCalificaciones(extraerAsignacionIdOpcional(input));

    return { ok: true, data: null };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible eliminar la actividad evaluativa.',
      ),
    };
  }
}

export async function registrarCalificacionAction(
  input: unknown,
): Promise<AccionCalificacionesResultado<CalificacionDTO>> {
  const parsed = RegistrarCalificacionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa la calificación ingresada.',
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
    const guardada = await createCalificacionesService(
      supabase,
    ).registrarCalificacion(parsed.data);

    revalidarRutasCalificaciones(extraerAsignacionIdOpcional(input));

    return {
      ok: true,
      data: {
        id: guardada.id,
        actividad_id: guardada.actividad_id,
        estudiante_id: guardada.estudiante_id,
        nota: guardada.nota,
        updated_at: guardada.updated_at,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible registrar la calificación.',
      ),
    };
  }
}

export async function registrarCalificacionesLoteAction(
  input: unknown,
): Promise<AccionCalificacionesResultado<CalificacionDTO[]>> {
  const parsed = RegistrarCalificacionesLoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa las calificaciones ingresadas.',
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
    const guardadas = await createCalificacionesService(
      supabase,
    ).registrarCalificacionesLote(parsed.data);

    revalidarRutasCalificaciones(extraerAsignacionIdOpcional(input));

    return {
      ok: true,
      data: guardadas.map((cal) => ({
        id: cal.id,
        actividad_id: cal.actividad_id,
        estudiante_id: cal.estudiante_id,
        nota: cal.nota,
        updated_at: cal.updated_at,
      })),
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible guardar las calificaciones.',
      ),
    };
  }
}

export async function eliminarCalificacionAction(
  input: unknown,
): Promise<AccionCalificacionesResultado<null>> {
  const parsed = EliminarCalificacionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Revisa los datos de la calificación a eliminar.',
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
    await createCalificacionesService(supabase).eliminarCalificacion(
      parsed.data,
    );

    revalidarRutasCalificaciones(extraerAsignacionIdOpcional(input));

    return { ok: true, data: null };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUserMessage(
        error,
        'No fue posible eliminar la calificación.',
      ),
    };
  }
}
