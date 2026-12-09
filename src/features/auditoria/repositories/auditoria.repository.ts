import type { SupabaseClient } from '@supabase/supabase-js';
import { NOTA_APROBATORIA_DEFAULT } from '@/features/calificaciones/schemas/calificaciones.schema';
import type { Database, Tables } from '@/shared/supabase/types';

export type GrupoAuditoriaCatalogo = Pick<
  Tables<'grupos'>,
  'id' | 'nombre' | 'anio_lectivo'
>;

export type CargaAuditoriaCatalogo = Pick<
  Tables<'carga_academica'>,
  'id' | 'grupo_id' | 'materia' | 'color_hex' | 'activa'
> & {
  grupo: GrupoAuditoriaCatalogo | null;
};

export type EstudianteAuditoriaCatalogo = Pick<
  Tables<'estudiantes'>,
  'id' | 'grupo_id' | 'numero_lista' | 'nombre_completo' | 'activo'
>;

export type CatalogosAuditoria = {
  grupos: GrupoAuditoriaCatalogo[];
  cargas: CargaAuditoriaCatalogo[];
  estudiantes: EstudianteAuditoriaCatalogo[];
};

export type AuditoriaCargaJoin = Pick<
  Tables<'carga_academica'>,
  'id' | 'materia' | 'color_hex' | 'grupo_id'
> & {
  grupo: GrupoAuditoriaCatalogo | null;
};

export type AuditoriaEstudianteJoin = Pick<
  Tables<'estudiantes'>,
  'id' | 'numero_lista' | 'nombre_completo' | 'grupo_id'
>;

export type AsistenciaAuditoriaRow = Tables<'asistencias'> & {
  estudiante: AuditoriaEstudianteJoin | null;
  carga: AuditoriaCargaJoin | null;
};

export type ObservacionAuditoriaRow = Tables<'observaciones'> & {
  estudiante: AuditoriaEstudianteJoin | null;
  carga: AuditoriaCargaJoin | null;
};

export type PlaneacionAuditoriaRow = Tables<'planeaciones'> & {
  carga: AuditoriaCargaJoin | null;
};

export type ActividadAuditoriaJoin = Pick<
  Tables<'actividades_evaluativas'>,
  'id' | 'asignacion_id' | 'periodo' | 'nombre' | 'porcentaje' | 'fecha'
>;

export type EstadoDesempenoAuditoria = 'Aprobado' | 'En riesgo';

export type CalificacionAuditoriaRow = Tables<'calificaciones'> & {
  estudiante: AuditoriaEstudianteJoin | null;
  actividad: ActividadAuditoriaJoin | null;
  carga: AuditoriaCargaJoin | null;
  nota_aprobatoria: number;
  estado_desempeno: EstadoDesempenoAuditoria;
};

export type ResultadoCalificacionesAuditoria = {
  calificaciones: CalificacionAuditoriaRow[];
  calificacionesDisponibles: boolean;
  notaAprobatoria: number;
};

export type FiltrosRangoBase = {
  fechaInicio: string;
  fechaFin: string;
  asignacionId?: string;
  asignacionIdsPermitidas?: string[];
};

export type FiltrosRangoConEstudiante = FiltrosRangoBase & {
  estudianteId?: string;
};

/**
 * Detecta errores de tabla ausente en PostgreSQL/PostgREST (`42P01` / `PGRST205`) para mantener compatibilidad sin migración S6.
 */
export function esErrorTablaFaltante(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false;
  }

  const codigo = (error as { code?: unknown }).code;
  return codigo === '42P01' || codigo === 'PGRST205';
}

export function createAuditoriaRepository(supabase: SupabaseClient<Database>) {
  return {
    async listarCatalogosFiltro(docenteId: string): Promise<CatalogosAuditoria> {
      const [gruposRes, cargasRes, estudiantesRes] = await Promise.all([
        supabase
          .from('grupos')
          .select('id, nombre, anio_lectivo')
          .eq('docente_id', docenteId)
          .order('anio_lectivo', { ascending: false })
          .order('nombre', { ascending: true }),
        supabase
          .from('carga_academica')
          .select(
            'id, grupo_id, materia, color_hex, activa, grupo:grupos(id, nombre, anio_lectivo)',
          )
          .eq('docente_id', docenteId)
          .order('activa', { ascending: false })
          .order('materia', { ascending: true }),
        supabase
          .from('estudiantes')
          .select('id, grupo_id, numero_lista, nombre_completo, activo')
          .eq('docente_id', docenteId)
          .order('numero_lista', { ascending: true })
          .order('nombre_completo', { ascending: true }),
      ]);

      if (gruposRes.error) throw gruposRes.error;
      if (cargasRes.error) throw cargasRes.error;
      if (estudiantesRes.error) throw estudiantesRes.error;

      return {
        grupos: gruposRes.data ?? [],
        cargas: cargasRes.data ?? [],
        estudiantes: estudiantesRes.data ?? [],
      };
    },

    async listarAsistenciasEnRango(
      docenteId: string,
      filtros: FiltrosRangoConEstudiante,
    ): Promise<AsistenciaAuditoriaRow[]> {
      if (
        !filtros.asignacionId &&
        filtros.asignacionIdsPermitidas !== undefined &&
        filtros.asignacionIdsPermitidas.length === 0
      ) {
        return [];
      }

      let query = supabase
        .from('asistencias')
        .select(
          '*, estudiante:estudiantes(id, numero_lista, nombre_completo, grupo_id), carga:carga_academica(id, materia, color_hex, grupo_id, grupo:grupos(id, nombre, anio_lectivo))',
        )
        .eq('docente_id', docenteId)
        .gte('fecha', filtros.fechaInicio)
        .lte('fecha', filtros.fechaFin);

      if (filtros.asignacionId) {
        query = query.eq('asignacion_id', filtros.asignacionId);
      } else if (filtros.asignacionIdsPermitidas) {
        query = query.in('asignacion_id', filtros.asignacionIdsPermitidas);
      }

      if (filtros.estudianteId) {
        query = query.eq('estudiante_id', filtros.estudianteId);
      }

      const { data, error } = await query
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },

    async listarObservacionesEnRango(
      docenteId: string,
      filtros: FiltrosRangoConEstudiante & { incluirAnuladas: boolean },
    ): Promise<ObservacionAuditoriaRow[]> {
      if (
        !filtros.asignacionId &&
        filtros.asignacionIdsPermitidas !== undefined &&
        filtros.asignacionIdsPermitidas.length === 0
      ) {
        return [];
      }

      let query = supabase
        .from('observaciones')
        .select(
          '*, estudiante:estudiantes(id, numero_lista, nombre_completo, grupo_id), carga:carga_academica(id, materia, color_hex, grupo_id, grupo:grupos(id, nombre, anio_lectivo))',
        )
        .eq('docente_id', docenteId)
        .gte('fecha', filtros.fechaInicio)
        .lte('fecha', filtros.fechaFin);

      if (!filtros.incluirAnuladas) {
        query = query.eq('anulada', false);
      }

      if (filtros.asignacionId) {
        query = query.eq('asignacion_id', filtros.asignacionId);
      } else if (filtros.asignacionIdsPermitidas) {
        query = query.in('asignacion_id', filtros.asignacionIdsPermitidas);
      }

      if (filtros.estudianteId) {
        query = query.eq('estudiante_id', filtros.estudianteId);
      }

      const { data, error } = await query
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },

    async listarPlaneacionesEnRango(
      docenteId: string,
      filtros: FiltrosRangoBase,
    ): Promise<PlaneacionAuditoriaRow[]> {
      if (
        !filtros.asignacionId &&
        filtros.asignacionIdsPermitidas !== undefined &&
        filtros.asignacionIdsPermitidas.length === 0
      ) {
        return [];
      }

      let query = supabase
        .from('planeaciones')
        .select(
          '*, carga:carga_academica(id, materia, color_hex, grupo_id, grupo:grupos(id, nombre, anio_lectivo))',
        )
        .eq('docente_id', docenteId)
        .gte('fecha_clase', filtros.fechaInicio)
        .lte('fecha_clase', filtros.fechaFin);

      if (filtros.asignacionId) {
        query = query.eq('asignacion_id', filtros.asignacionId);
      } else if (filtros.asignacionIdsPermitidas) {
        query = query.in('asignacion_id', filtros.asignacionIdsPermitidas);
      }

      const { data, error } = await query
        .order('fecha_clase', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },

    async listarCalificacionesEnRango(
      docenteId: string,
      filtros: FiltrosRangoConEstudiante,
    ): Promise<ResultadoCalificacionesAuditoria> {
      if (
        !filtros.asignacionId &&
        filtros.asignacionIdsPermitidas !== undefined &&
        filtros.asignacionIdsPermitidas.length === 0
      ) {
        return {
          calificaciones: [],
          calificacionesDisponibles: true,
          notaAprobatoria: NOTA_APROBATORIA_DEFAULT,
        };
      }

      const { data: configData, error: configError } = await supabase
        .from('configuracion_academica')
        .select('nota_aprobatoria')
        .eq('docente_id', docenteId)
        .maybeSingle();

      if (configError) {
        if (esErrorTablaFaltante(configError)) {
          return {
            calificaciones: [],
            calificacionesDisponibles: false,
            notaAprobatoria: NOTA_APROBATORIA_DEFAULT,
          };
        }
        throw configError;
      }

      const notaAprobatoria = configData
        ? Number(configData.nota_aprobatoria)
        : NOTA_APROBATORIA_DEFAULT;

      let actividadesQuery = supabase
        .from('actividades_evaluativas')
        .select(
          'id, asignacion_id, periodo, nombre, porcentaje, fecha, carga:carga_academica(id, materia, color_hex, grupo_id, grupo:grupos(id, nombre, anio_lectivo))',
        )
        .eq('docente_id', docenteId)
        .gte('fecha', filtros.fechaInicio)
        .lte('fecha', filtros.fechaFin);

      if (filtros.asignacionId) {
        actividadesQuery = actividadesQuery.eq(
          'asignacion_id',
          filtros.asignacionId,
        );
      } else if (filtros.asignacionIdsPermitidas) {
        actividadesQuery = actividadesQuery.in(
          'asignacion_id',
          filtros.asignacionIdsPermitidas,
        );
      }

      const { data: actividadesData, error: actividadesError } =
        await actividadesQuery
          .order('fecha', { ascending: false })
          .order('created_at', { ascending: false });

      if (actividadesError) {
        if (esErrorTablaFaltante(actividadesError)) {
          return {
            calificaciones: [],
            calificacionesDisponibles: false,
            notaAprobatoria,
          };
        }
        throw actividadesError;
      }

      const actividades = actividadesData ?? [];
      if (actividades.length === 0) {
        return {
          calificaciones: [],
          calificacionesDisponibles: true,
          notaAprobatoria,
        };
      }

      const actividadIds = actividades.map((item) => item.id);
      let calificacionesQuery = supabase
        .from('calificaciones')
        .select(
          '*, estudiante:estudiantes(id, numero_lista, nombre_completo, grupo_id)',
        )
        .eq('docente_id', docenteId)
        .in('actividad_id', actividadIds);

      if (filtros.estudianteId) {
        calificacionesQuery = calificacionesQuery.eq(
          'estudiante_id',
          filtros.estudianteId,
        );
      }

      const { data: calificacionesData, error: calificacionesError } =
        await calificacionesQuery;

      if (calificacionesError) {
        if (esErrorTablaFaltante(calificacionesError)) {
          return {
            calificaciones: [],
            calificacionesDisponibles: false,
            notaAprobatoria,
          };
        }
        throw calificacionesError;
      }

      const actividadesPorId = new Map(
        actividades.map((actividad) => [actividad.id, actividad]),
      );

      const combinadas: CalificacionAuditoriaRow[] = (
        calificacionesData ?? []
      ).map((row) => {
        const actividadRaw = actividadesPorId.get(row.actividad_id) ?? null;
        const actividad: ActividadAuditoriaJoin | null = actividadRaw
          ? {
              id: actividadRaw.id,
              asignacion_id: actividadRaw.asignacion_id,
              periodo: Number(actividadRaw.periodo),
              nombre: actividadRaw.nombre,
              porcentaje: Number(actividadRaw.porcentaje),
              fecha: actividadRaw.fecha,
            }
          : null;
        const nota = Number(row.nota);
        const estado_desempeno: EstadoDesempenoAuditoria =
          nota >= notaAprobatoria ? 'Aprobado' : 'En riesgo';

        return {
          ...row,
          nota,
          estudiante: row.estudiante,
          actividad,
          carga: actividadRaw?.carga ?? null,
          nota_aprobatoria: notaAprobatoria,
          estado_desempeno,
        };
      });

      combinadas.sort((a, b) => {
        const fechaA = a.actividad?.fecha ?? '';
        const fechaB = b.actividad?.fecha ?? '';
        if (fechaA !== fechaB) {
          return fechaA < fechaB ? 1 : -1;
        }

        const periodoA = a.actividad?.periodo ?? Number.MAX_SAFE_INTEGER;
        const periodoB = b.actividad?.periodo ?? Number.MAX_SAFE_INTEGER;
        if (periodoA !== periodoB) {
          return periodoA - periodoB;
        }

        const listaA = a.estudiante?.numero_lista ?? Number.MAX_SAFE_INTEGER;
        const listaB = b.estudiante?.numero_lista ?? Number.MAX_SAFE_INTEGER;
        return listaA - listaB;
      });

      return {
        calificaciones: combinadas,
        calificacionesDisponibles: true,
        notaAprobatoria,
      };
    },
  };
}
