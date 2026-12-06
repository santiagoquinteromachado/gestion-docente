import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import {
  createCargaRepository,
  type CargaConGrupo,
} from '@/features/carga-academica/repositories/carga.repository';
import {
  createEstudiantesRepository,
  type EstudianteRow,
} from '@/features/carga-academica/repositories/estudiantes.repository';
import {
  offlineQueue,
  type OfflineQueue,
} from '@/shared/supabase/offlineQueue';
import { DomainError } from '@/shared/errors/DomainError';
import type { Database, EstadoAsistencia } from '@/shared/supabase/types';
import { obtenerFechaAulaHoy } from '@/shared/utils/fechaAula';
import {
  FechaAulaSchema,
  parseOrThrow,
  requireDocenteId,
} from '@/shared/utils/serviceHelpers';
import {
  createAsistenciaRepository,
  type AsistenciaInsert,
  type AsistenciaRow,
} from '../repositories/asistencia.repository';
import {
  GuardarPaseListaSchema,
  RegistroAsistenciaSchema,
  type RegistroAsistenciaItemInput,
} from '../schemas/asistencia.schema';

export type EstudianteAsistenciaAula = {
  estudiante_id: string;
  numero_lista: number;
  nombre_completo: string;
  estado: EstadoAsistencia;
  observacion_excusa: string | null;
  tieneNovedad: boolean;
};

export type ResumenConteosAsistencia = {
  total: number;
  presentes: number;
  ausentes: number;
  tardanzas: number;
  excusas: number;
};

export type ListaAsistenciaAulaResult = {
  estudiantes: EstudianteAsistenciaAula[];
  resumenConteos: ResumenConteosAsistencia;
};

export type ContextoSalonAsistencia = {
  carga: CargaConGrupo;
  fecha: string;
  estudiantes: EstudianteAsistenciaAula[];
  resumenConteos: ResumenConteosAsistencia;
};

export type ExcepcionAsistenciaParticionada = {
  estudiante_id: string;
  estado: Exclude<EstadoAsistencia, 'PRESENTE'>;
  observacion_excusa: string | null;
};

export type RegistrosAsistenciaParticionados = {
  excepciones: ExcepcionAsistenciaParticionada[];
  revertidosAPresenteIds: string[];
};

const AsignacionIdSchema = z.uuid(
  'El identificador de la asignación no es válido.',
);

/**
 * Construye la lista ordenada de aula asumiendo PRESENTE por defecto y calcula conteos.
 */
export function construirListaAsistenciaAula(
  estudiantes: ReadonlyArray<
    Pick<EstudianteRow, 'id' | 'numero_lista' | 'nombre_completo'>
  >,
  registrosGuardados: ReadonlyArray<
    Pick<AsistenciaRow, 'estudiante_id' | 'estado' | 'observacion_excusa'>
  >,
): ListaAsistenciaAulaResult {
  const registrosPorEstudiante = new Map(
    registrosGuardados.map((registro) => [registro.estudiante_id, registro]),
  );

  const ordenados = [...estudiantes].sort(
    (a, b) => a.numero_lista - b.numero_lista,
  );

  let presentes = 0;
  let ausentes = 0;
  let tardanzas = 0;
  let excusas = 0;

  const lista: EstudianteAsistenciaAula[] = ordenados.map((estudiante) => {
    const registro = registrosPorEstudiante.get(estudiante.id);
    const estado: EstadoAsistencia = registro?.estado ?? 'PRESENTE';
    const tieneNovedad = estado !== 'PRESENTE';

    switch (estado) {
      case 'PRESENTE':
        presentes += 1;
        break;
      case 'AUSENTE':
        ausentes += 1;
        break;
      case 'TARDANZA':
        tardanzas += 1;
        break;
      case 'EXCUSA':
        excusas += 1;
        break;
    }

    return {
      estudiante_id: estudiante.id,
      numero_lista: estudiante.numero_lista,
      nombre_completo: estudiante.nombre_completo,
      estado,
      observacion_excusa: tieneNovedad
        ? (registro?.observacion_excusa ?? null)
        : null,
      tieneNovedad,
    };
  });

  return {
    estudiantes: lista,
    resumenConteos: {
      total: lista.length,
      presentes,
      ausentes,
      tardanzas,
      excusas,
    },
  };
}

/**
 * Separa los registros en novedades por guardar y estudiantes revertidos a PRESENTE.
 */
export function particionarRegistrosAsistencia(
  registros: ReadonlyArray<RegistroAsistenciaItemInput>,
): RegistrosAsistenciaParticionados {
  const excepciones: ExcepcionAsistenciaParticionada[] = [];
  const revertidosAPresenteIds: string[] = [];

  for (const registro of registros) {
    if (registro.estado === 'PRESENTE') {
      revertidosAPresenteIds.push(registro.estudiante_id);
    } else {
      excepciones.push({
        estudiante_id: registro.estudiante_id,
        estado: registro.estado,
        observacion_excusa:
          registro.estado === 'EXCUSA'
            ? (registro.observacion_excusa ?? null)
            : null,
      });
    }
  }

  return { excepciones, revertidosAPresenteIds };
}

/**
 * Valida y encola un registro de asistencia en la cola offline del navegador.
 */
export async function encolarAsistenciaOffline(
  input: unknown,
  queue: OfflineQueue = offlineQueue,
): Promise<boolean> {
  const datos = parseOrThrow(RegistroAsistenciaSchema, input);

  if (typeof window === 'undefined') {
    return false;
  }

  await queue.enqueue({
    table: 'asistencias',
    op: 'upsert',
    onConflict: 'asignacion_id,estudiante_id,fecha',
    payload: {
      asignacion_id: datos.asignacion_id,
      estudiante_id: datos.estudiante_id,
      fecha: datos.fecha,
      estado: datos.estado,
      observacion_excusa:
        datos.estado === 'EXCUSA' ? (datos.observacion_excusa ?? null) : null,
    },
  });

  return true;
}

export function createAsistenciaService(supabase: SupabaseClient<Database>) {
  const cargaRepo = createCargaRepository(supabase);
  const estudiantesRepo = createEstudiantesRepository(supabase);
  const asistenciaRepo = createAsistenciaRepository(supabase);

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

  return {
    async obtenerContextoSalon(
      asignacionId: string,
      fecha?: string,
    ): Promise<ContextoSalonAsistencia> {
      const asignacionIdValido = parseOrThrow(AsignacionIdSchema, asignacionId);
      const fechaOperativa =
        fecha !== undefined
          ? parseOrThrow(FechaAulaSchema, fecha)
          : obtenerFechaAulaHoy();
      const docenteId = await requireDocenteId(supabase);

      const carga = await cargaRepo.findByIdWithGrupo(
        asignacionIdValido,
        docenteId,
      );
      if (!carga) {
        throw new DomainError(
          'La asignación académica no existe o no pertenece al docente.',
          'NOT_FOUND',
        );
      }

      const [estudiantesActivos, registrosGuardados] = await Promise.all([
        estudiantesRepo.listByGrupo(carga.grupo_id, docenteId, {
          soloActivos: true,
        }),
        asistenciaRepo.listarPorAsignacionYFecha(
          asignacionIdValido,
          docenteId,
          fechaOperativa,
        ),
      ]);

      const { estudiantes, resumenConteos } = construirListaAsistenciaAula(
        estudiantesActivos,
        registrosGuardados,
      );

      return {
        carga,
        fecha: fechaOperativa,
        estudiantes,
        resumenConteos,
      };
    },

    async registrarAsistenciaEstudiante(
      input: unknown,
    ): Promise<AsistenciaRow | null> {
      const datos = parseOrThrow(RegistroAsistenciaSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const carga = await assertAsignacionDelDocente(
        datos.asignacion_id,
        docenteId,
      );
      const estudiantesGrupo = await estudiantesRepo.listByGrupo(
        carga.grupo_id,
        docenteId,
        { soloActivos: true },
      );

      const perteneceAlGrupo = estudiantesGrupo.some(
        (estudiante) => estudiante.id === datos.estudiante_id,
      );
      if (!perteneceAlGrupo) {
        throw new DomainError(
          'El estudiante no pertenece al grupo de esta asignación.',
          'FORBIDDEN',
        );
      }

      if (datos.estado === 'PRESENTE') {
        await asistenciaRepo.eliminarExcepcion(
          datos.asignacion_id,
          datos.estudiante_id,
          docenteId,
          datos.fecha,
        );
        return null;
      }

      return asistenciaRepo.upsertExcepcion({
        docente_id: docenteId,
        asignacion_id: datos.asignacion_id,
        estudiante_id: datos.estudiante_id,
        fecha: datos.fecha,
        estado: datos.estado,
        observacion_excusa:
          datos.estado === 'EXCUSA' ? (datos.observacion_excusa ?? null) : null,
        updated_at: new Date().toISOString(),
      });
    },

    async guardarPaseListaPorExcepcion(input: unknown): Promise<{
      excepcionesGuardadas: AsistenciaRow[];
      revertidosAPresenteIds: string[];
    }> {
      const datos = parseOrThrow(GuardarPaseListaSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const carga = await assertAsignacionDelDocente(
        datos.asignacion_id,
        docenteId,
      );
      const estudiantesGrupo = await estudiantesRepo.listByGrupo(
        carga.grupo_id,
        docenteId,
        { soloActivos: true },
      );
      const estudiantesValidos = new Set(
        estudiantesGrupo.map((estudiante) => estudiante.id),
      );

      for (const registro of datos.registros) {
        if (!estudiantesValidos.has(registro.estudiante_id)) {
          throw new DomainError(
            'Uno o más estudiantes no pertenecen al grupo de esta asignación.',
            'FORBIDDEN',
          );
        }
      }

      const { excepciones, revertidosAPresenteIds } =
        particionarRegistrosAsistencia(datos.registros);

      const ahoraIso = new Date().toISOString();
      const payloads: AsistenciaInsert[] = excepciones.map((excepcion) => ({
        docente_id: docenteId,
        asignacion_id: datos.asignacion_id,
        estudiante_id: excepcion.estudiante_id,
        fecha: datos.fecha,
        estado: excepcion.estado,
        observacion_excusa: excepcion.observacion_excusa,
        updated_at: ahoraIso,
      }));

      const [excepcionesGuardadas] = await Promise.all([
        payloads.length > 0
          ? asistenciaRepo.upsertExcepcionesLote(payloads)
          : Promise.resolve([]),
        revertidosAPresenteIds.length > 0
          ? asistenciaRepo.eliminarExcepcionesLote(
              datos.asignacion_id,
              revertidosAPresenteIds,
              docenteId,
              datos.fecha,
            )
          : Promise.resolve(),
      ]);

      return {
        excepcionesGuardadas,
        revertidosAPresenteIds,
      };
    },
  };
}
