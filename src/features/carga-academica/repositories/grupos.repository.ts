import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  Tables,
  TablesInsert,
} from '@/shared/supabase/types';

export type GrupoRow = Tables<'grupos'>;
export type GrupoInsert = TablesInsert<'grupos'>;

export function createGruposRepository(supabase: SupabaseClient<Database>) {
  return {
    async listByDocente(docenteId: string): Promise<GrupoRow[]> {
      const { data, error } = await supabase
        .from('grupos')
        .select('*')
        .eq('docente_id', docenteId)
        .order('anio_lectivo', { ascending: false })
        .order('nombre', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },

    async findById(id: string, docenteId: string): Promise<GrupoRow | null> {
      const { data, error } = await supabase
        .from('grupos')
        .select('*')
        .eq('id', id)
        .eq('docente_id', docenteId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },

    async create(payload: GrupoInsert): Promise<GrupoRow> {
      const { data, error } = await supabase
        .from('grupos')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
  };
}
