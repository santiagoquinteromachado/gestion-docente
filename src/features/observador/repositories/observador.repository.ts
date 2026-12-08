import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  CategoriaObservacion,
  Database,
  Tables,
  TablesInsert,
  TablesUpdate,
} from '@/shared/supabase/types';

export type ObservacionRow = Tables<'observaciones'>;
export type ObservacionInsert = TablesInsert<'observaciones'>;

export type ObservacionBandejaRow = ObservacionRow & {
  estudiante: Pick<
    Tables<'estudiantes'>,
    'id' | 'numero_lista' | 'nombre_completo'
  > | null;
  carga:
    | (Pick<Tables<'carga_academica'>, 'id' | 'materia' | 'color_hex' | 'activa'> & {
        grupo: Pick<Tables<'grupos'>, 'id' | 'nombre' | 'anio_lectivo'> | null;
      })
    | null;
};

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

    async findByIdConContexto(
      id: string,
      docenteId: string,
    ): Promise<ObservacionBandejaRow | null> {
      const { data, error } = await supabase
        .from('observaciones')
        .select(
          '*, estudiante:estudiantes(id, numero_lista, nombre_completo), carga:carga_academica(id, materia, color_hex, activa, grupo:grupos(id, nombre, anio_lectivo))',
        )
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

    async listarBandejaDocente(
      docenteId: string,
      opciones?: { soloPendientes?: boolean; asignacionId?: string },
    ): Promise<ObservacionBandejaRow[]> {
      let query = supabase
        .from('observaciones')
        .select(
          '*, estudiante:estudiantes(id, numero_lista, nombre_completo), carga:carga_academica(id, materia, color_hex, activa, grupo:grupos(id, nombre, anio_lectivo))',
        )
        .eq('docente_id', docenteId)
        .eq('anulada', false);

      if (opciones?.soloPendientes !== false) {
        query = query.eq('revisada_en_pc', false);
      }

      if (opciones?.asignacionId) {
        query = query.eq('asignacion_id', opciones.asignacionId);
      }

      const { data, error } = await query
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data ?? [];
    },

    async contarPendientesRevision(docenteId: string): Promise<number> {
      const { count, error } = await supabase
        .from('observaciones')
        .select('id', { count: 'exact', head: true })
        .eq('docente_id', docenteId)
        .eq('anulada', false)
        .eq('revisada_en_pc', false);

      if (error) throw error;
      return count ?? 0;
    },

    async actualizarRevisionPc(
      id: string,
      docenteId: string,
      payload: {
        detalle_formal: string;
        revisada_en_pc: boolean;
        categoria?: CategoriaObservacion;
      },
    ): Promise<ObservacionRow> {
      const updatePayload: TablesUpdate<'observaciones'> = {
        detalle_formal: payload.detalle_formal,
        revisada_en_pc: payload.revisada_en_pc,
        ...(payload.categoria !== undefined
          ? { categoria: payload.categoria }
          : {}),
      };

      const { data, error } = await supabase
        .from('observaciones')
        .update(updatePayload)
        .eq('id', id)
        .eq('docente_id', docenteId)
        .eq('anulada', false)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
  };
}
