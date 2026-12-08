export type TabSalon = 'asistencia' | 'calificaciones';

export type EstadoAsistenciaUI =
  | 'PRESENTE'
  | 'AUSENTE'
  | 'TARDANZA'
  | 'EXCUSA';

export type CategoriaObservacionUI =
  | 'TAREA'
  | 'CONVIVENCIA'
  | 'PARTICIPACION'
  | 'ACADEMICO'
  | 'OTRO';

export type EstudianteSalonItem = {
  estudiante_id: string;
  numero_lista: number;
  nombre_completo: string;
  estado: EstadoAsistenciaUI;
  observacion_excusa: string | null;
  tieneNovedad: boolean;
};

export type ResumenConteosSalon = {
  total: number;
  presentes: number;
  ausentes: number;
  tardanzas: number;
  excusas: number;
};

export type ObservacionSalonItem = {
  id: string;
  asignacion_id: string;
  estudiante_id: string;
  fecha: string;
  categoria: CategoriaObservacionUI;
  nota_rapida: string;
  anulada: boolean;
  motivo_anulacion: string | null;
  created_at: string;
};

export type CargaSalonInfo = {
  id: string;
  grupo_id: string;
  materia: string;
  color_hex: string;
  grupo: {
    id: string;
    nombre: string;
    anio_lectivo: number;
  } | null;
};

export type MateriaActivaChip = {
  id: string;
  materia: string;
  color_hex: string;
  grupoNombre: string;
};

export type AccionSalonResultado<T> =
  | {
      ok: true;
      data: T;
      modoOffline?: boolean;
      message?: string;
    }
  | {
      ok: false;
      error: string;
    };

export type RegistroPaseListaPayload = {
  estudiante_id: string;
  estado: EstadoAsistenciaUI;
  observacion_excusa?: string | null;
};

export type SalonAcciones = {
  registrarAsistenciaEstudiante: (input: {
    asignacion_id: string;
    estudiante_id: string;
    fecha: string;
    estado: EstadoAsistenciaUI;
    observacion_excusa?: string | null;
  }) => Promise<AccionSalonResultado<null>>;
  guardarPaseLista: (input: {
    asignacion_id: string;
    fecha: string;
    registros: RegistroPaseListaPayload[];
  }) => Promise<AccionSalonResultado<{ guardados: number }>>;
  crearObservacionRapida: (input: {
    id?: string;
    asignacion_id: string;
    estudiante_id: string;
    fecha: string;
    categoria: CategoriaObservacionUI;
    nota_rapida: string;
  }) => Promise<AccionSalonResultado<ObservacionSalonItem>>;
  anularObservacion: (
    asignacionId: string,
    input: {
      id: string;
      motivo_anulacion: string;
    },
  ) => Promise<
    AccionSalonResultado<{
      id: string;
      anulada: boolean;
      motivo_anulacion: string | null;
    }>
  >;
};
