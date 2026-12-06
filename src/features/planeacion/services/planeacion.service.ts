import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createCargaRepository } from '@/features/carga-academica/repositories/carga.repository';
import { DomainError } from '@/shared/errors/DomainError';
import {
  offlineQueue,
  type OfflineQueue,
} from '@/shared/supabase/offlineQueue';
import type { Database } from '@/shared/supabase/types';
import { parseOrThrow, requireDocenteId } from '@/shared/utils/serviceHelpers';
import {
  createPlaneacionRepository,
  type PlaneacionConCarga,
  type PlaneacionRow,
} from '../repositories/planeacion.repository';
import {
  ActualizarPlaneacionSchema,
  CambiarEjecucionPlaneacionSchema,
  CrearPlaneacionSchema,
  EliminarPlaneacionSchema,
} from '../schemas/planeacion.schema';

const AsignacionIdSchema = z.uuid(
  'El identificador de la asignación no es válido.',
);

function normalizarTextoBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export type EstadoFiltroPlaneacion = 'TODAS' | 'PENDIENTES' | 'EJECUTADAS';

export type ConteosPlaneaciones = {
  total: number;
  pendientes: number;
  ejecutadas: number;
};

/**
 * Filtra planeaciones en memoria por asignación, búsqueda textual y estado de ejecución.
 */
export function filtrarPlaneaciones(
  planeaciones: ReadonlyArray<PlaneacionConCarga>,
  filtros: {
    asignacionId?: string;
    estado?: EstadoFiltroPlaneacion;
    busqueda?: string;
  },
): {
  planeaciones: PlaneacionConCarga[];
  conteos: ConteosPlaneaciones;
} {
  const termino = filtros.busqueda
    ? normalizarTextoBusqueda(filtros.busqueda)
    : '';

  const baseFiltrada = planeaciones.filter((item) => {
    if (filtros.asignacionId && item.asignacion_id !== filtros.asignacionId) {
      return false;
    }

    if (termino.length > 0) {
      const tema = normalizarTextoBusqueda(item.tema);
      const objetivo = normalizarTextoBusqueda(item.objetivo_pedagogico ?? '');
      const materia = normalizarTextoBusqueda(item.carga?.materia ?? '');
      const grupo = normalizarTextoBusqueda(item.carga?.grupo?.nombre ?? '');

      if (
        !tema.includes(termino) &&
        !objetivo.includes(termino) &&
        !materia.includes(termino) &&
        !grupo.includes(termino)
      ) {
        return false;
      }
    }

    return true;
  });

  let pendientes = 0;
  let ejecutadas = 0;
  for (const item of baseFiltrada) {
    if (item.ejecutada) {
      ejecutadas += 1;
    } else {
      pendientes += 1;
    }
  }

  const estado = filtros.estado ?? 'TODAS';
  const filtradasPorEstado =
    estado === 'PENDIENTES'
      ? baseFiltrada.filter((item) => !item.ejecutada)
      : estado === 'EJECUTADAS'
        ? baseFiltrada.filter((item) => item.ejecutada)
        : baseFiltrada;

  return {
    planeaciones: filtradasPorEstado,
    conteos: {
      total: baseFiltrada.length,
      pendientes,
      ejecutadas,
    },
  };
}

/**
 * Valida y encola el cambio de estado de ejecución de una planeación en la cola offline.
 */
export async function encolarEjecucionPlaneacionOffline(
  input: unknown,
  queue: OfflineQueue = offlineQueue,
): Promise<boolean> {
  const datos = parseOrThrow(CambiarEjecucionPlaneacionSchema, input);

  if (typeof window === 'undefined') {
    return false;
  }

  await queue.enqueue({
    table: 'planeaciones',
    op: 'update',
    payload: {
      id: datos.id,
      ejecutada: datos.ejecutada,
    },
  });

  return true;
}

export function createPlaneacionService(supabase: SupabaseClient<Database>) {
  const cargaRepo = createCargaRepository(supabase);
  const planeacionRepo = createPlaneacionRepository(supabase);

  async function assertAsignacionDelDocente(
    asignacionId: string,
    docenteId: string,
  ) {
    const carga = await cargaRepo.findById(asignacionId, docenteId);
    if (!carga) {
      throw new DomainError(
        'La asignación académica no existe o no pertenece al docente.',
        'NOT_FOUND',
      );
    }
    return carga;
  }

  async function assertPlaneacionDelDocente(id: string, docenteId: string) {
    const planeacion = await planeacionRepo.findById(id, docenteId);
    if (!planeacion) {
      throw new DomainError(
        'La planeación no existe o no pertenece al docente.',
        'NOT_FOUND',
      );
    }
    return planeacion;
  }

  return {
    async listarPlaneaciones(opciones?: {
      asignacionId?: string;
      soloPendientes?: boolean;
    }): Promise<PlaneacionConCarga[]> {
      const docenteId = await requireDocenteId(supabase);
      const asignacionIdValido =
        opciones?.asignacionId !== undefined
          ? parseOrThrow(AsignacionIdSchema, opciones.asignacionId)
          : undefined;

      return planeacionRepo.listarPorDocente(docenteId, {
        asignacionId: asignacionIdValido,
        soloPendientes: opciones?.soloPendientes,
      });
    },

    async crearPlaneacion(input: unknown): Promise<PlaneacionRow> {
      const datos = parseOrThrow(CrearPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertAsignacionDelDocente(datos.asignacion_id, docenteId);

      const objetivo =
        datos.objetivo_pedagogico && datos.objetivo_pedagogico.length > 0
          ? datos.objetivo_pedagogico
          : null;

      return planeacionRepo.create({
        docente_id: docenteId,
        asignacion_id: datos.asignacion_id,
        fecha_clase: datos.fecha_clase,
        tema: datos.tema,
        objetivo_pedagogico: objetivo,
        recursos_urls: datos.recursos_urls,
        ejecutada: datos.ejecutada,
      });
    },

    async actualizarPlaneacion(input: unknown): Promise<PlaneacionRow> {
      const datos = parseOrThrow(ActualizarPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertPlaneacionDelDocente(datos.id, docenteId);
      await assertAsignacionDelDocente(datos.asignacion_id, docenteId);

      const objetivo =
        datos.objetivo_pedagogico && datos.objetivo_pedagogico.length > 0
          ? datos.objetivo_pedagogico
          : null;

      return planeacionRepo.update(datos.id, docenteId, {
        asignacion_id: datos.asignacion_id,
        fecha_clase: datos.fecha_clase,
        tema: datos.tema,
        objetivo_pedagogico: objetivo,
        recursos_urls: datos.recursos_urls,
        ejecutada: datos.ejecutada,
      });
    },

    async cambiarEjecucionPlaneacion(input: unknown): Promise<PlaneacionRow> {
      const datos = parseOrThrow(CambiarEjecucionPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertPlaneacionDelDocente(datos.id, docenteId);

      return planeacionRepo.setEjecutada(datos.id, docenteId, datos.ejecutada);
    },

    async eliminarPlaneacion(input: unknown): Promise<void> {
      const datos = parseOrThrow(EliminarPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertPlaneacionDelDocente(datos.id, docenteId);

      await planeacionRepo.remove(datos.id, docenteId);
    },
  };
}
