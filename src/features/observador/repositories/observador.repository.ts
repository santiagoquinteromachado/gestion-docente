import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  Tables,
  TablesInsert,
} from '@/shared/supabase/types';

export type ObservacionRow = Tables<'observaciones'>;
export type ObservacionInsert = TablesInsert<'observaciones'>;

export function createObservadorRepository(supabase: SupabaseClient<Database>) {
  return {
    async listarPorAsignacionYFecha(
      asignacionId: string,
      docenteId: string,
      fecha: string,
    ): Promise<ObservacionRow[]> {
      const { data, error } = await supabase
        .from('observaciones')
        .select('*')
        .eq('asignacion_id', asignacionId)
        .eq('docente_id', docenteId)
        .eq('fecha', fecha)
        .eq('anulada', false)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },

    async findById(
      id: string,
      docenteId: string,
    ): Promise<ObservacionRow | null> {
      const { data, error } = await supabase
        .from('observaciones')
        .select('*')
        .eq('id', id)
        .eq('docente_id', docenteId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },

    async crearRapida(payload: ObservacionInsert): Promise<ObservacionRow> {
      const { data, error } = await supabase
        .from('observaciones')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      return data;
    },

    async anular(
      id: string,
      docenteId: string,
      motivoAnulacion: string,
    ): Promise<ObservacionRow> {
      const { data, error } = await supabase
        .from('observaciones')
        .update({
          anulada: true,
          motivo_anulacion: motivoAnulacion,
        })
        .eq('id', id)
        .eq('docente_id', docenteId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
  };
}
