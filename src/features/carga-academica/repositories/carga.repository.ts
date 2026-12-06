import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  Tables,
  TablesInsert,
} from '@/shared/supabase/types';

export type CargaAcademicaRow = Tables<'carga_academica'>;
export type CargaAcademicaInsert = TablesInsert<'carga_academica'>;

export type CargaConGrupo = CargaAcademicaRow & {
  grupo: Pick<Tables<'grupos'>, 'id' | 'nombre' | 'anio_lectivo'> | null;
};

export function createCargaRepository(supabase: SupabaseClient<Database>) {
  return {
    async listByDocente(
      docenteId: string,
      options?: { soloActivas?: boolean },
    ): Promise<CargaConGrupo[]> {
      let query = supabase
        .from('carga_academica')
        .select('*, grupo:grupos(id, nombre, anio_lectivo)')
        .eq('docente_id', docenteId)
        .order('activa', { ascending: false })
        .order('created_at', { ascending: true });

      if (options?.soloActivas !== undefined) {
        query = query.eq('activa', options.soloActivas);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data ?? [];
    },

    async findById(
      id: string,
      docenteId: string,
    ): Promise<CargaAcademicaRow | null> {
      const { data, error } = await supabase
        .from('carga_academica')
        .select('*')
        .eq('id', id)
        .eq('docente_id', docenteId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },

    async findByIdWithGrupo(
      id: string,
      docenteId: string,
    ): Promise<CargaConGrupo | null> {
      const { data, error } = await supabase
        .from('carga_academica')
        .select('*, grupo:grupos(id, nombre, anio_lectivo)')
        .eq('id', id)
        .eq('docente_id', docenteId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },

    async create(payload: CargaAcademicaInsert): Promise<CargaAcademicaRow> {
      const { data, error } = await supabase
        .from('carga_academica')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      return data;
    },

    async setActiva(
      id: string,
      docenteId: string,
      activa: boolean,
    ): Promise<CargaAcademicaRow> {
      const { data, error } = await supabase
        .from('carga_academica')
        .update({ activa })
        .eq('id', id)
        .eq('docente_id', docenteId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
  };
}
