export type GrupoItem = {
  id: string;
  docente_id: string;
  nombre: string;
  anio_lectivo: number;
  created_at: string;
};

export type CargaAcademicaItem = {
  id: string;
  docente_id: string;
  grupo_id: string;
  materia: string;
  color_hex: string;
  activa: boolean;
  created_at: string;
};

export type CargaConGrupoItem = CargaAcademicaItem & {
  grupo: {
    id: string;
    nombre: string;
    anio_lectivo: number;
  } | null;
};

export type EstudianteItem = {
  id: string;
  docente_id: string;
  grupo_id: string;
  numero_lista: number;
  nombre_completo: string;
  activo: boolean;
  created_at: string;
};

export type ResumenDashboardData = {
  docenteId: string;
  grupos: GrupoItem[];
  cargas: CargaConGrupoItem[];
  conteoEstudiantesPorGrupo: Record<string, number>;
};

export type ResumenCalificacionTarjeta = {
  periodoActivo: number;
  totalActividades: number;
  porcentajeConfigurado: number;
  promedioGeneral: number | null;
  notaAprobatoria: number;
};

export type AccionResultado<T> =
  | {
      ok: true;
      data: T;
      message?: string;
    }
  | {
      ok: false;
      error: string;
    };

export type DashboardAcciones = {
  crearGrupo: (input: {
    nombre: string;
    anio_lectivo: number;
  }) => Promise<AccionResultado<GrupoItem>>;
  crearCarga: (input: {
    grupo_id: string;
    materia: string;
    color_hex: string;
  }) => Promise<AccionResultado<CargaAcademicaItem>>;
  cambiarEstadoCarga: (input: {
    id: string;
    activa: boolean;
  }) => Promise<AccionResultado<CargaAcademicaItem>>;
  importarEstudiantes: (input: {
    grupo_id: string;
    estudiantes: { numero_lista: number; nombre_completo: string }[];
  }) => Promise<AccionResultado<EstudianteItem[]>>;
  obtenerEstudiantesGrupo: (
    grupoId: string,
  ) => Promise<AccionResultado<EstudianteItem[]>>;
};
