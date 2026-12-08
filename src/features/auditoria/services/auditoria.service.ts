import type { SupabaseClient } from '@supabase/supabase-js';
import {
  normalizarRecursosUrls,
  type RecursoPlaneacionMixto,
} from '@/features/planeacion/schemas/planeacion.schema';
import { DomainError } from '@/shared/errors/DomainError';
import type { Database } from '@/shared/supabase/types';
import { parseOrThrow, requireDocenteId } from '@/shared/utils/serviceHelpers';
import {
  createAuditoriaRepository,
  type AsistenciaAuditoriaRow,
  type CatalogosAuditoria,
  type ObservacionAuditoriaRow,
  type PlaneacionAuditoriaRow,
} from '../repositories/auditoria.repository';
import {
  FiltroAuditoriaSchema,
  type FiltroAuditoriaInput,
} from '../schemas/auditoria.schema';
import type { MetricasAuditoria } from './csvExport';

export type { MetricasAuditoria } from './csvExport';

export type PlaneacionAuditoriaConRecursos = PlaneacionAuditoriaRow & {
  recursos: RecursoPlaneacionMixto[];
};

export type ReporteAuditoria = {
  filtros: FiltroAuditoriaInput;
  catalogos: CatalogosAuditoria;
  metricas: MetricasAuditoria;
  asistencias: AsistenciaAuditoriaRow[];
  observaciones: ObservacionAuditoriaRow[];
  planeaciones: PlaneacionAuditoriaConRecursos[];
};

export type AsistenciaMetricable = {
  estado: string;
};

export type ObservacionMetricable = {
  revisada_en_pc: boolean;
  anulada: boolean;
};

export type PlaneacionMetricable = {
  ejecutada: boolean;
};

export type AsistenciaFiltrable = AsistenciaMetricable & {
  observacion_excusa: string | null;
  estudiante: { nombre_completo: string } | null;
  carga: { materia: string; grupo: { nombre: string } | null } | null;
};

export type ObservacionFiltrable = ObservacionMetricable & {
  categoria: string;
  nota_rapida: string;
  detalle_formal: string | null;
  motivo_anulacion: string | null;
  estudiante: { nombre_completo: string } | null;
  carga: { materia: string; grupo: { nombre: string } | null } | null;
};

export type PlaneacionFiltrable = PlaneacionMetricable & {
  tema: string;
  objetivo_pedagogico: string | null;
  carga: { materia: string; grupo: { nombre: string } | null } | null;
};

function normalizarTextoBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function incluyeTermino(
  termino: string,
  campos: ReadonlyArray<string | null | undefined>,
): boolean {
  return campos.some((campo) =>
    normalizarTextoBusqueda(campo ?? '').includes(termino),
  );
}

/**
 * Calcula los totales y porcentajes consolidados de auditoría sobre los registros filtrados.
 */
export function calcularMetricasAuditoria(registros: {
  asistencias: ReadonlyArray<AsistenciaMetricable>;
  observaciones: ReadonlyArray<ObservacionMetricable>;
  planeaciones: ReadonlyArray<PlaneacionMetricable>;
}): MetricasAuditoria {
  let presente = 0;
  let ausente = 0;
  let tardanza = 0;
  let excusa = 0;

  for (const item of registros.asistencias) {
    switch (item.estado) {
      case 'PRESENTE':
        presente += 1;
        break;
      case 'AUSENTE':
        ausente += 1;
        break;
      case 'TARDANZA':
        tardanza += 1;
        break;
      case 'EXCUSA':
        excusa += 1;
        break;
      default:
        break;
    }
  }

  let activas = 0;
  let pendientesRevisionPc = 0;
  let formalizadas = 0;
  let anuladas = 0;

  for (const obs of registros.observaciones) {
    if (obs.anulada) {
      anuladas += 1;
    } else {
      activas += 1;
      if (obs.revisada_en_pc) {
        formalizadas += 1;
      } else {
        pendientesRevisionPc += 1;
      }
    }
  }

  let ejecutadas = 0;
  let pendientes = 0;

  for (const plan of registros.planeaciones) {
    if (plan.ejecutada) {
      ejecutadas += 1;
    } else {
      pendientes += 1;
    }
  }

  const totalPlaneaciones = registros.planeaciones.length;
  const porcentajeEjecucion =
    totalPlaneaciones === 0
      ? 0
      : Math.round((ejecutadas / totalPlaneaciones) * 100);

  return {
    asistencias: {
      total: registros.asistencias.length,
      presente,
      ausente,
      tardanza,
      excusa,
    },
    observaciones: {
      total: registros.observaciones.length,
      activas,
      pendientesRevisionPc,
      formalizadas,
      anuladas,
    },
    planeaciones: {
      total: totalPlaneaciones,
      ejecutadas,
      pendientes,
      porcentajeEjecucion,
    },
  };
}

/**
 * Filtra en memoria los registros de los tres módulos por texto libre sin distinguir tildes ni mayúsculas.
 */
export function filtrarRegistrosAuditoriaPorTexto<
  TAsistencia extends AsistenciaFiltrable,
  TObservacion extends ObservacionFiltrable,
  TPlaneacion extends PlaneacionFiltrable,
>(
  registros: {
    asistencias: ReadonlyArray<TAsistencia>;
    observaciones: ReadonlyArray<TObservacion>;
    planeaciones: ReadonlyArray<TPlaneacion>;
  },
  busqueda: string,
): {
  asistencias: TAsistencia[];
  observaciones: TObservacion[];
  planeaciones: TPlaneacion[];
} {
  const termino = normalizarTextoBusqueda(busqueda);
  if (termino.length === 0) {
    return {
      asistencias: [...registros.asistencias],
      observaciones: [...registros.observaciones],
      planeaciones: [...registros.planeaciones],
    };
  }

  const asistencias = registros.asistencias.filter((item) =>
    incluyeTermino(termino, [
      item.estudiante?.nombre_completo,
      item.carga?.materia,
      item.carga?.grupo?.nombre,
      item.estado,
      item.observacion_excusa,
    ]),
  );

  const observaciones = registros.observaciones.filter((item) =>
    incluyeTermino(termino, [
      item.estudiante?.nombre_completo,
      item.carga?.materia,
      item.carga?.grupo?.nombre,
      item.categoria,
      item.nota_rapida,
      item.detalle_formal,
      item.motivo_anulacion,
    ]),
  );

  const planeaciones = registros.planeaciones.filter((item) =>
    incluyeTermino(termino, [
      item.carga?.materia,
      item.carga?.grupo?.nombre,
      item.tema,
      item.objetivo_pedagogico,
    ]),
  );

  return {
    asistencias,
    observaciones,
    planeaciones,
  };
}

export function createAuditoriaService(supabase: SupabaseClient<Database>) {
  const auditoriaRepo = createAuditoriaRepository(supabase);

  return {
    async obtenerCatalogosAuditoria(): Promise<CatalogosAuditoria> {
      const docenteId = await requireDocenteId(supabase);
      return auditoriaRepo.listarCatalogosFiltro(docenteId);
    },

    async consultarReporteAuditoria(input: unknown): Promise<ReporteAuditoria> {
      const filtros = parseOrThrow(FiltroAuditoriaSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const catalogos = await auditoriaRepo.listarCatalogosFiltro(docenteId);

      if (filtros.grupoId) {
        const grupoExiste = catalogos.grupos.some(
          (grupo) => grupo.id === filtros.grupoId,
        );
        if (!grupoExiste) {
          throw new DomainError(
            'El grupo seleccionado no existe o no pertenece al docente.',
            'NOT_FOUND',
          );
        }
      }

      if (filtros.asignacionId) {
        const carga = catalogos.cargas.find(
          (item) => item.id === filtros.asignacionId,
        );
        if (!carga) {
          throw new DomainError(
            'La asignación académica no existe o no pertenece al docente.',
            'NOT_FOUND',
          );
        }

        if (filtros.grupoId && carga.grupo_id !== filtros.grupoId) {
          throw new DomainError(
            'La materia seleccionada no pertenece al grupo filtrado.',
            'VALIDATION_ERROR',
          );
        }
      }

      if (filtros.estudianteId) {
        const estudianteExiste = catalogos.estudiantes.some(
          (estudiante) => estudiante.id === filtros.estudianteId,
        );
        if (!estudianteExiste) {
          throw new DomainError(
            'El estudiante seleccionado no existe o no pertenece al docente.',
            'NOT_FOUND',
          );
        }
      }

      const asignacionIdsPermitidas =
        filtros.grupoId && !filtros.asignacionId
          ? catalogos.cargas
              .filter((carga) => carga.grupo_id === filtros.grupoId)
              .map((carga) => carga.id)
          : undefined;

      const [asistenciasRaw, observacionesRaw, planeacionesRaw] =
        await Promise.all([
          auditoriaRepo.listarAsistenciasEnRango(docenteId, {
            fechaInicio: filtros.fechaInicio,
            fechaFin: filtros.fechaFin,
            asignacionId: filtros.asignacionId,
            estudianteId: filtros.estudianteId,
            asignacionIdsPermitidas,
          }),
          auditoriaRepo.listarObservacionesEnRango(docenteId, {
            fechaInicio: filtros.fechaInicio,
            fechaFin: filtros.fechaFin,
            asignacionId: filtros.asignacionId,
            estudianteId: filtros.estudianteId,
            asignacionIdsPermitidas,
            incluirAnuladas: filtros.incluirAnuladas,
          }),
          auditoriaRepo.listarPlaneacionesEnRango(docenteId, {
            fechaInicio: filtros.fechaInicio,
            fechaFin: filtros.fechaFin,
            asignacionId: filtros.asignacionId,
            asignacionIdsPermitidas,
          }),
        ]);

      const filtrados = filtrarRegistrosAuditoriaPorTexto(
        {
          asistencias: asistenciasRaw,
          observaciones: observacionesRaw,
          planeaciones: planeacionesRaw,
        },
        filtros.busqueda,
      );

      const planeaciones: PlaneacionAuditoriaConRecursos[] =
        filtrados.planeaciones.map((plan) => ({
          ...plan,
          recursos: normalizarRecursosUrls(plan.recursos_urls),
        }));

      const metricas = calcularMetricasAuditoria({
        asistencias: filtrados.asistencias,
        observaciones: filtrados.observaciones,
        planeaciones,
      });

      return {
        filtros,
        catalogos,
        metricas,
        asistencias: filtrados.asistencias,
        observaciones: filtrados.observaciones,
        planeaciones,
      };
    },
  };
}
