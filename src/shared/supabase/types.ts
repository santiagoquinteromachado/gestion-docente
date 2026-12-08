export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type EstadoAsistencia = 'PRESENTE' | 'AUSENTE' | 'TARDANZA' | 'EXCUSA';

export type CategoriaObservacion =
  | 'TAREA'
  | 'CONVIVENCIA'
  | 'PARTICIPACION'
  | 'ACADEMICO'
  | 'OTRO';

export type Database = {
  public: {
    Tables: {
      grupos: {
        Row: {
          id: string;
          docente_id: string;
          nombre: string;
          anio_lectivo: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          docente_id: string;
          nombre: string;
          anio_lectivo?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          docente_id?: string;
          nombre?: string;
          anio_lectivo?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      estudiantes: {
        Row: {
          id: string;
          docente_id: string;
          grupo_id: string;
          numero_lista: number;
          nombre_completo: string;
          activo: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          docente_id: string;
          grupo_id: string;
          numero_lista: number;
          nombre_completo: string;
          activo?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          docente_id?: string;
          grupo_id?: string;
          numero_lista?: number;
          nombre_completo?: string;
          activo?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'estudiantes_grupo_id_fkey';
            columns: ['grupo_id'];
            isOneToOne: false;
            referencedRelation: 'grupos';
            referencedColumns: ['id'];
          },
        ];
      };
      carga_academica: {
        Row: {
          id: string;
          docente_id: string;
          grupo_id: string;
          materia: string;
          color_hex: string;
          activa: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          docente_id: string;
          grupo_id: string;
          materia: string;
          color_hex?: string;
          activa?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          docente_id?: string;
          grupo_id?: string;
          materia?: string;
          color_hex?: string;
          activa?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'carga_academica_grupo_id_fkey';
            columns: ['grupo_id'];
            isOneToOne: false;
            referencedRelation: 'grupos';
            referencedColumns: ['id'];
          },
        ];
      };
      asistencias: {
        Row: {
          id: string;
          docente_id: string;
          asignacion_id: string;
          estudiante_id: string;
          fecha: string;
          estado: EstadoAsistencia;
          observacion_excusa: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          docente_id: string;
          asignacion_id: string;
          estudiante_id: string;
          fecha?: string;
          estado: EstadoAsistencia;
          observacion_excusa?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          docente_id?: string;
          asignacion_id?: string;
          estudiante_id?: string;
          fecha?: string;
          estado?: EstadoAsistencia;
          observacion_excusa?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'asistencias_asignacion_id_fkey';
            columns: ['asignacion_id'];
            isOneToOne: false;
            referencedRelation: 'carga_academica';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'asistencias_estudiante_id_fkey';
            columns: ['estudiante_id'];
            isOneToOne: false;
            referencedRelation: 'estudiantes';
            referencedColumns: ['id'];
          },
        ];
      };
      observaciones: {
        Row: {
          id: string;
          docente_id: string;
          asignacion_id: string;
          estudiante_id: string;
          fecha: string;
          categoria: CategoriaObservacion;
          nota_rapida: string;
          detalle_formal: string | null;
          revisada_en_pc: boolean;
          anulada: boolean;
          motivo_anulacion: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          docente_id: string;
          asignacion_id: string;
          estudiante_id: string;
          fecha?: string;
          categoria: CategoriaObservacion;
          nota_rapida: string;
          detalle_formal?: string | null;
          revisada_en_pc?: boolean;
          anulada?: boolean;
          motivo_anulacion?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          docente_id?: string;
          asignacion_id?: string;
          estudiante_id?: string;
          fecha?: string;
          categoria?: CategoriaObservacion;
          nota_rapida?: string;
          detalle_formal?: string | null;
          revisada_en_pc?: boolean;
          anulada?: boolean;
          motivo_anulacion?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'observaciones_asignacion_id_fkey';
            columns: ['asignacion_id'];
            isOneToOne: false;
            referencedRelation: 'carga_academica';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'observaciones_estudiante_id_fkey';
            columns: ['estudiante_id'];
            isOneToOne: false;
            referencedRelation: 'estudiantes';
            referencedColumns: ['id'];
          },
        ];
      };
      planeaciones: {
        Row: {
          id: string;
          docente_id: string;
          asignacion_id: string;
          fecha_clase: string;
          tema: string;
          objetivo_pedagogico: string | null;
          justificacion_ia: string | null;
          recursos_urls: Json;
          ejecutada: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          docente_id: string;
          asignacion_id: string;
          fecha_clase: string;
          tema: string;
          objetivo_pedagogico?: string | null;
          justificacion_ia?: string | null;
          recursos_urls?: Json;
          ejecutada?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          docente_id?: string;
          asignacion_id?: string;
          fecha_clase?: string;
          tema?: string;
          objetivo_pedagogico?: string | null;
          justificacion_ia?: string | null;
          recursos_urls?: Json;
          ejecutada?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'planeaciones_asignacion_id_fkey';
            columns: ['asignacion_id'];
            isOneToOne: false;
            referencedRelation: 'carga_academica';
            referencedColumns: ['id'];
          },
        ];
      };
      configuracion_academica: {
        Row: {
          docente_id: string;
          cantidad_periodos: number;
          nota_aprobatoria: number;
          updated_at: string;
        };
        Insert: {
          docente_id: string;
          cantidad_periodos?: number;
          nota_aprobatoria?: number;
          updated_at?: string;
        };
        Update: {
          docente_id?: string;
          cantidad_periodos?: number;
          nota_aprobatoria?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      actividades_evaluativas: {
        Row: {
          id: string;
          docente_id: string;
          asignacion_id: string;
          periodo: number;
          nombre: string;
          porcentaje: number;
          fecha: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          docente_id: string;
          asignacion_id: string;
          periodo: number;
          nombre: string;
          porcentaje: number;
          fecha?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          docente_id?: string;
          asignacion_id?: string;
          periodo?: number;
          nombre?: string;
          porcentaje?: number;
          fecha?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'actividades_evaluativas_asignacion_id_fkey';
            columns: ['asignacion_id'];
            isOneToOne: false;
            referencedRelation: 'carga_academica';
            referencedColumns: ['id'];
          },
        ];
      };
      calificaciones: {
        Row: {
          id: string;
          docente_id: string;
          actividad_id: string;
          estudiante_id: string;
          nota: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          docente_id: string;
          actividad_id: string;
          estudiante_id: string;
          nota: number;
          updated_at?: string;
        };
        Update: {
          id?: string;
          docente_id?: string;
          actividad_id?: string;
          estudiante_id?: string;
          nota?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'calificaciones_actividad_id_fkey';
            columns: ['actividad_id'];
            isOneToOne: false;
            referencedRelation: 'actividades_evaluativas';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calificaciones_estudiante_id_fkey';
            columns: ['estudiante_id'];
            isOneToOne: false;
            referencedRelation: 'estudiantes';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      estado_asistencia: EstadoAsistencia;
      categoria_observacion: CategoriaObservacion;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];

export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];

export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];

export type Enums<T extends keyof Database['public']['Enums']> =
  Database['public']['Enums'][T];
