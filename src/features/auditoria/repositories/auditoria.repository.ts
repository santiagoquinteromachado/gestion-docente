import type { SupabaseClient } from '@supabase/supabase-js';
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

export type FiltrosRangoBase = {
  fechaInicio: string;
  fechaFin: string;
  asignacionId?: string;
  asignacionIdsPermitidas?: string[];
};

export type FiltrosRangoConEstudiante = FiltrosRangoBase & {
  estudianteId?: string;
};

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
  };
}
