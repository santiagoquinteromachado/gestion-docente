import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  Tables,
  TablesInsert,
  TablesUpdate,
} from '@/shared/supabase/types';

export type PlaneacionRow = Tables<'planeaciones'>;
export type PlaneacionInsert = TablesInsert<'planeaciones'>;
export type PlaneacionUpdate = TablesUpdate<'planeaciones'>;

export type PlaneacionConCarga = PlaneacionRow & {
  carga:
    | (Pick<Tables<'carga_academica'>, 'id' | 'materia' | 'color_hex' | 'activa'> & {
        grupo: Pick<Tables<'grupos'>, 'id' | 'nombre' | 'anio_lectivo'> | null;
      })
    | null;
};

export function createPlaneacionRepository(
  supabase: SupabaseClient<Database>,
) {
  return {
    async listarPorDocente(
      docenteId: string,
      opciones?: { asignacionId?: string; soloPendientes?: boolean },
    ): Promise<PlaneacionConCarga[]> {
      let query = supabase
        .from('planeaciones')
        .select(
          '*, carga:carga_academica(id, materia, color_hex, activa, grupo:grupos(id, nombre, anio_lectivo))',
        )
        .eq('docente_id', docenteId);

      if (opciones?.asignacionId) {
        query = query.eq('asignacion_id', opciones.asignacionId);
      }

      if (opciones?.soloPendientes) {
        query = query.eq('ejecutada', false);
      }

      const { data, error } = await query
        .order('fecha_clase', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },

    async findById(
      id: string,
      docenteId: string,
    ): Promise<PlaneacionRow | null> {
      const { data, error } = await supabase
        .from('planeaciones')
        .select('*')
        .eq('id', id)
        .eq('docente_id', docenteId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },

    async create(payload: PlaneacionInsert): Promise<PlaneacionRow> {
      const { data, error } = await supabase
        .from('planeaciones')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      return data;
    },

    async update(
      id: string,
      docenteId: string,
      payload: Omit<PlaneacionUpdate, 'id' | 'docente_id' | 'created_at'>,
    ): Promise<PlaneacionRow> {
      const { data, error } = await supabase
        .from('planeaciones')
        .update(payload)
        .eq('id', id)
        .eq('docente_id', docenteId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },

    async setEjecutada(
      id: string,
      docenteId: string,
      ejecutada: boolean,
    ): Promise<PlaneacionRow> {
      const { data, error } = await supabase
        .from('planeaciones')
        .update({ ejecutada })
        .eq('id', id)
        .eq('docente_id', docenteId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },

    async remove(id: string, docenteId: string): Promise<void> {
      const { error } = await supabase
        .from('planeaciones')
        .delete()
        .eq('id', id)
        .eq('docente_id', docenteId);

      if (error) throw error;
    },
  };
}
