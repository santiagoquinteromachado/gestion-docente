import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  Tables,
  TablesInsert,
} from '@/shared/supabase/types';

export type AsistenciaRow = Tables<'asistencias'>;
export type AsistenciaInsert = TablesInsert<'asistencias'>;

export function createAsistenciaRepository(supabase: SupabaseClient<Database>) {
  return {
    async listarPorAsignacionYFecha(
      asignacionId: string,
      docenteId: string,
      fecha: string,
    ): Promise<AsistenciaRow[]> {
      const { data, error } = await supabase
        .from('asistencias')
        .select('*')
        .eq('asignacion_id', asignacionId)
        .eq('docente_id', docenteId)
        .eq('fecha', fecha);

      if (error) throw error;
      return data ?? [];
    },

    async upsertExcepcion(payload: AsistenciaInsert): Promise<AsistenciaRow> {
      const { data, error } = await supabase
        .from('asistencias')
        .upsert(payload, { onConflict: 'asignacion_id,estudiante_id,fecha' })
        .select()
        .single();

      if (error) throw error;
      return data;
    },

    async upsertExcepcionesLote(
      payloads: AsistenciaInsert[],
    ): Promise<AsistenciaRow[]> {
      if (payloads.length === 0) {
        return [];
      }

      const { data, error } = await supabase
        .from('asistencias')
        .upsert(payloads, { onConflict: 'asignacion_id,estudiante_id,fecha' })
        .select();

      if (error) throw error;
      return data ?? [];
    },

    async eliminarExcepcion(
      asignacionId: string,
      estudianteId: string,
      docenteId: string,
      fecha: string,
    ): Promise<void> {
      const { error } = await supabase
        .from('asistencias')
        .delete()
        .eq('asignacion_id', asignacionId)
        .eq('estudiante_id', estudianteId)
        .eq('docente_id', docenteId)
        .eq('fecha', fecha);

      if (error) throw error;
    },

    async eliminarExcepcionesLote(
      asignacionId: string,
      estudianteIds: string[],
      docenteId: string,
      fecha: string,
    ): Promise<void> {
      if (estudianteIds.length === 0) {
        return;
      }

      const { error } = await supabase
        .from('asistencias')
        .delete()
        .eq('asignacion_id', asignacionId)
        .eq('docente_id', docenteId)
        .eq('fecha', fecha)
        .in('estudiante_id', estudianteIds);

      if (error) throw error;
    },
  };
}
