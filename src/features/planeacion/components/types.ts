import type {
  RecursoEnlacePlaneacion,
  RecursoPlaneacionMixto,
  RecursoStorageGuia,
} from '../schemas/planeacion.schema';

export type RecursoEnlaceItem = RecursoEnlacePlaneacion;

export type MateriaPlaneacionItem = {
  id: string;
  materia: string;
  color_hex: string;
  grupoNombre: string;
  grupoId: string;
  anioLectivo: number;
};

export type PlaneacionCargaInfo = {
  id: string;
  materia: string;
  color_hex: string;
  activa: boolean;
  grupo: {
    id: string;
    nombre: string;
    anio_lectivo: number;
  } | null;
};

export type PlaneacionItem = {
  id: string;
  asignacion_id: string;
  fecha_clase: string;
  tema: string;
  objetivo_pedagogico: string | null;
  justificacion_ia: string | null;
  recursos_urls: RecursoPlaneacionMixto[];
  ejecutada: boolean;
  created_at: string;
  carga: PlaneacionCargaInfo | null;
};

export type PlaneacionGuardadaData = {
  id: string;
  asignacion_id: string;
  fecha_clase: string;
  tema: string;
  objetivo_pedagogico: string | null;
  justificacion_ia: string | null;
  recursos_urls: RecursoPlaneacionMixto[];
  ejecutada: boolean;
  created_at: string;
};

export type CrearPlaneacionPayload = {
  asignacion_id: string;
  fecha_clase: string;
  tema: string;
  objetivo_pedagogico?: string | null;
  justificacion_ia?: string | null;
  recursos_urls: RecursoPlaneacionMixto[];
  ejecutada: boolean;
};

export type ActualizarPlaneacionPayload = CrearPlaneacionPayload & {
  id: string;
};

export type AccionPlaneacionResultado<T> =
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

export type PlaneacionAcciones = {
  crearPlaneacion: (
    input: CrearPlaneacionPayload,
  ) => Promise<AccionPlaneacionResultado<PlaneacionGuardadaData>>;
  actualizarPlaneacion: (
    input: ActualizarPlaneacionPayload,
  ) => Promise<AccionPlaneacionResultado<PlaneacionGuardadaData>>;
  cambiarEjecucionPlaneacion: (input: {
    id: string;
    ejecutada: boolean;
  }) => Promise<AccionPlaneacionResultado<{ id: string; ejecutada: boolean }>>;
  eliminarPlaneacion: (input: {
    id: string;
  }) => Promise<AccionPlaneacionResultado<{ id: string }>>;
  subirGuiaPlaneacion: (input: {
    planeacionId: string;
    archivo: File;
  }) => Promise<
    AccionPlaneacionResultado<{
      planeacionId: string;
      recurso: RecursoStorageGuia;
    }>
  >;
  obtenerUrlFirmadaGuia: (input: {
    planeacionId: string;
    path: string;
  }) => Promise<
    AccionPlaneacionResultado<{
      signedUrl: string;
      path: string;
      expiresIn: number;
    }>
  >;
  eliminarGuiaPlaneacion: (input: {
    planeacionId: string;
    path: string;
  }) => Promise<
    AccionPlaneacionResultado<{
      planeacionId: string;
      pathEliminado: string;
    }>
  >;
  generarJustificacionIa: (input: {
    asignacion_id: string;
    tema: string;
    objetivo_pedagogico?: string | null;
  }) => Promise<AccionPlaneacionResultado<{ justificacion: string }>>;
};
