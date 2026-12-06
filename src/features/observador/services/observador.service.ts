import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createCargaRepository } from '@/features/carga-academica/repositories/carga.repository';
import { createEstudiantesRepository } from '@/features/carga-academica/repositories/estudiantes.repository';
import {
  offlineQueue,
  type OfflineQueue,
} from '@/shared/supabase/offlineQueue';
import type { Database } from '@/shared/supabase/types';
import { obtenerFechaAulaHoy } from '@/shared/utils/fechaAula';
import {
  FechaAulaSchema,
  parseOrThrow,
  requireDocenteId,
} from '@/shared/utils/serviceHelpers';
import {
  createObservadorRepository,
  type ObservacionRow,
} from '../repositories/observador.repository';
import {
  AnularObservacionSchema,
  ObservacionSchema,
} from '../schemas/observacion.schema';

const AsignacionIdSchema = z.uuid(
  'El identificador de la asignación no es válido.',
);

/**
 * Valida y encola una observación rápida offline generando UUID optimista si falta.
 */
export async function encolarObservacionRapidaOffline(
  input: unknown,
  queue: OfflineQueue = offlineQueue,
): Promise<string | null> {
  const datos = parseOrThrow(ObservacionSchema, input);

  if (typeof window === 'undefined') {
    return null;
  }

  const id = datos.id ?? crypto.randomUUID();

  await queue.enqueue({
    table: 'observaciones',
    op: 'insert',
    payload: {
      id,
      asignacion_id: datos.asignacion_id,
      estudiante_id: datos.estudiante_id,
      fecha: datos.fecha,
      categoria: datos.categoria,
      nota_rapida: datos.nota_rapida,
      revisada_en_pc: false,
      anulada: false,
    },
  });

  return id;
}

/**
 * Valida y encola la anulación lógica (soft delete) de una observación en la cola offline.
 */
export async function encolarAnulacionObservacionOffline(
  input: unknown,
  queue: OfflineQueue = offlineQueue,
): Promise<boolean> {
  const datos = parseOrThrow(AnularObservacionSchema, input);

  if (typeof window === 'undefined') {
    return false;
  }

  await queue.enqueue({
    table: 'observaciones',
    op: 'update',
    payload: {
      id: datos.id,
      anulada: true,
      motivo_anulacion: datos.motivo_anulacion,
    },
  });

  return true;
}

export function createObservadorService(supabase: SupabaseClient<Database>) {
  const cargaRepo = createCargaRepository(supabase);
  const estudiantesRepo = createEstudiantesRepository(supabase);
  const observadorRepo = createObservadorRepository(supabase);

  return {
    async listarObservacionesDelDia(
      asignacionId: string,
      fecha?: string,
    ): Promise<ObservacionRow[]> {
      const asignacionIdValido = parseOrThrow(AsignacionIdSchema, asignacionId);
      const fechaOperativa =
        fecha !== undefined
          ? parseOrThrow(FechaAulaSchema, fecha)
          : obtenerFechaAulaHoy();
      const docenteId = await requireDocenteId(supabase);

      const carga = await cargaRepo.findById(asignacionIdValido, docenteId);
      if (!carga) {
        throw new Error(
          'La asignación académica no existe o no pertenece al docente.',
        );
      }

      return observadorRepo.listarPorAsignacionYFecha(
        asignacionIdValido,
        docenteId,
        fechaOperativa,
      );
    },

    async crearObservacionRapida(input: unknown): Promise<ObservacionRow> {
      const datos = parseOrThrow(ObservacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const carga = await cargaRepo.findById(datos.asignacion_id, docenteId);
      if (!carga) {
        throw new Error(
          'La asignación académica no existe o no pertenece al docente.',
        );
      }

      const estudiantesGrupo = await estudiantesRepo.listByGrupo(
        carga.grupo_id,
        docenteId,
        { soloActivos: true },
      );

      const perteneceAlGrupo = estudiantesGrupo.some(
        (estudiante) => estudiante.id === datos.estudiante_id,
      );
      if (!perteneceAlGrupo) {
        throw new Error(
          'El estudiante no pertenece al grupo de esta asignación.',
        );
      }

      return observadorRepo.crearRapida({
        ...(datos.id ? { id: datos.id } : {}),
        docente_id: docenteId,
        asignacion_id: datos.asignacion_id,
        estudiante_id: datos.estudiante_id,
        fecha: datos.fecha,
        categoria: datos.categoria,
        nota_rapida: datos.nota_rapida,
        revisada_en_pc: false,
        anulada: false,
      });
    },

    async anularObservacion(input: unknown): Promise<ObservacionRow> {
      const datos = parseOrThrow(AnularObservacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const existente = await observadorRepo.findById(datos.id, docenteId);
      if (!existente) {
        throw new Error(
          'La observación no existe o no pertenece al docente.',
        );
      }

      return observadorRepo.anular(
        datos.id,
        docenteId,
        datos.motivo_anulacion,
      );
    },
  };
}
