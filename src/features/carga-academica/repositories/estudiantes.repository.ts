import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  Tables,
  TablesInsert,
} from '@/shared/supabase/types';

export type EstudianteRow = Tables<'estudiantes'>;
export type EstudianteInsert = TablesInsert<'estudiantes'>;

export function createEstudiantesRepository(supabase: SupabaseClient<Database>) {
  return {
    async listByGrupo(
      grupoId: string,
      docenteId: string,
      options?: { soloActivos?: boolean },
    ): Promise<EstudianteRow[]> {
      const soloActivos = options?.soloActivos ?? true;
      let query = supabase
        .from('estudiantes')
        .select('*')
        .eq('grupo_id', grupoId)
        .eq('docente_id', docenteId)
        .order('numero_lista', { ascending: true });

      if (soloActivos) {
        query = query.eq('activo', true);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data ?? [];
    },

    async countByGrupoIds(
      grupoIds: string[],
      docenteId: string,
    ): Promise<Record<string, number>> {
      const conteo: Record<string, number> = {};
      for (const id of grupoIds) {
        conteo[id] = 0;
      }

      if (grupoIds.length === 0) {
        return conteo;
      }

      const { data, error } = await supabase
        .from('estudiantes')
        .select('grupo_id')
        .in('grupo_id', grupoIds)
        .eq('docente_id', docenteId)
        .eq('activo', true);

      if (error) throw error;

      for (const row of data ?? []) {
        conteo[row.grupo_id] = (conteo[row.grupo_id] ?? 0) + 1;
      }

      return conteo;
    },

    async upsertMany(
      estudiantes: EstudianteInsert[],
    ): Promise<EstudianteRow[]> {
      if (estudiantes.length === 0) {
        return [];
      }

      const { data, error } = await supabase
        .from('estudiantes')
        .upsert(estudiantes, { onConflict: 'grupo_id,numero_lista' })
        .select();

      if (error) throw error;
      return data ?? [];
    },
  };
}
