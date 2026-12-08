import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  Tables,
  TablesInsert,
  TablesUpdate,
} from '@/shared/supabase/types';

export type ConfiguracionAcademicaRow = Tables<'configuracion_academica'>;
export type ConfiguracionAcademicaInsert =
  TablesInsert<'configuracion_academica'>;

export type ActividadEvaluativaRow = Tables<'actividades_evaluativas'>;
export type ActividadEvaluativaInsert = TablesInsert<'actividades_evaluativas'>;
export type ActividadEvaluativaUpdate = TablesUpdate<'actividades_evaluativas'>;

export type CalificacionRow = Tables<'calificaciones'>;
export type CalificacionInsert = TablesInsert<'calificaciones'>;

function normalizarConfiguracion(
  row: ConfiguracionAcademicaRow,
): ConfiguracionAcademicaRow {
  return {
    ...row,
    cantidad_periodos: Number(row.cantidad_periodos),
    nota_aprobatoria: Number(row.nota_aprobatoria),
  };
}

function normalizarActividad(
  row: ActividadEvaluativaRow,
): ActividadEvaluativaRow {
  return {
    ...row,
    periodo: Number(row.periodo),
    porcentaje: Number(row.porcentaje),
  };
}

function normalizarCalificacion(row: CalificacionRow): CalificacionRow {
  return {
    ...row,
    nota: Number(row.nota),
  };
}

export function createCalificacionesRepository(
  supabase: SupabaseClient<Database>,
) {
  return {
    async obtenerConfiguracionAcademica(
      docenteId: string,
    ): Promise<ConfiguracionAcademicaRow | null> {
      const { data, error } = await supabase
        .from('configuracion_academica')
        .select('*')
        .eq('docente_id', docenteId)
        .maybeSingle();

      if (error) throw error;
      return data ? normalizarConfiguracion(data) : null;
    },

    async upsertConfiguracionAcademica(
      payload: ConfiguracionAcademicaInsert,
    ): Promise<ConfiguracionAcademicaRow> {
      const { data, error } = await supabase
        .from('configuracion_academica')
        .upsert(payload, { onConflict: 'docente_id' })
        .select()
        .single();

      if (error) throw error;
      return normalizarConfiguracion(data);
    },

    async listarActividadesPorAsignacionYPeriodo(
      asignacionId: string,
      docenteId: string,
      periodo: number,
    ): Promise<ActividadEvaluativaRow[]> {
      const { data, error } = await supabase
        .from('actividades_evaluativas')
        .select('*')
        .eq('docente_id', docenteId)
        .eq('asignacion_id', asignacionId)
        .eq('periodo', periodo)
        .order('fecha', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data ?? []).map(normalizarActividad);
    },

    async listarActividadesPorDocente(
      docenteId: string,
      asignacionIds?: ReadonlyArray<string>,
    ): Promise<ActividadEvaluativaRow[]> {
      if (asignacionIds !== undefined && asignacionIds.length === 0) {
        return [];
      }

      let query = supabase
        .from('actividades_evaluativas')
        .select('*')
        .eq('docente_id', docenteId);

      if (asignacionIds !== undefined) {
        query = query.in('asignacion_id', [...asignacionIds]);
      }

      const { data, error } = await query
        .order('periodo', { ascending: true })
        .order('fecha', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data ?? []).map(normalizarActividad);
    },

    async findActividadById(
      id: string,
      docenteId: string,
    ): Promise<ActividadEvaluativaRow | null> {
      const { data, error } = await supabase
        .from('actividades_evaluativas')
        .select('*')
        .eq('id', id)
        .eq('docente_id', docenteId)
        .maybeSingle();

      if (error) throw error;
      return data ? normalizarActividad(data) : null;
    },

    async crearActividad(
      payload: ActividadEvaluativaInsert,
    ): Promise<ActividadEvaluativaRow> {
      const { data, error } = await supabase
        .from('actividades_evaluativas')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      return normalizarActividad(data);
    },

    async actualizarActividad(
      id: string,
      docenteId: string,
      payload: Omit<ActividadEvaluativaUpdate, 'id' | 'docente_id'>,
    ): Promise<ActividadEvaluativaRow> {
      const { data, error } = await supabase
        .from('actividades_evaluativas')
        .update(payload)
        .eq('id', id)
        .eq('docente_id', docenteId)
        .select()
        .single();

      if (error) throw error;
      return normalizarActividad(data);
    },

    async eliminarActividad(id: string, docenteId: string): Promise<void> {
      const { error } = await supabase
        .from('actividades_evaluativas')
        .delete()
        .eq('id', id)
        .eq('docente_id', docenteId);

      if (error) throw error;
    },

    async listarCalificacionesPorActividades(
      actividadIds: ReadonlyArray<string>,
      docenteId: string,
    ): Promise<CalificacionRow[]> {
      if (actividadIds.length === 0) {
        return [];
      }

      const { data, error } = await supabase
        .from('calificaciones')
        .select('*')
        .eq('docente_id', docenteId)
        .in('actividad_id', [...actividadIds]);

      if (error) throw error;
      return (data ?? []).map(normalizarCalificacion);
    },

    async upsertCalificacion(
      payload: CalificacionInsert,
    ): Promise<CalificacionRow> {
      const { data, error } = await supabase
        .from('calificaciones')
        .upsert(payload, { onConflict: 'actividad_id,estudiante_id' })
        .select()
        .single();

      if (error) throw error;
      return normalizarCalificacion(data);
    },

    async upsertCalificacionesLote(
      payloads: ReadonlyArray<CalificacionInsert>,
    ): Promise<CalificacionRow[]> {
      if (payloads.length === 0) {
        return [];
      }

      const { data, error } = await supabase
        .from('calificaciones')
        .upsert([...payloads], { onConflict: 'actividad_id,estudiante_id' })
        .select();

      if (error) throw error;
      return (data ?? []).map(normalizarCalificacion);
    },

    async eliminarCalificacion(
      actividadId: string,
      estudianteId: string,
      docenteId: string,
    ): Promise<void> {
      const { error } = await supabase
        .from('calificaciones')
        .delete()
        .eq('docente_id', docenteId)
        .eq('actividad_id', actividadId)
        .eq('estudiante_id', estudianteId);

      if (error) throw error;
    },
  };
}
