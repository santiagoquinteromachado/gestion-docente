export type RecursoPlaneacionItem = {
  titulo: string;
  url: string;
};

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
  recursos_urls: RecursoPlaneacionItem[];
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
  recursos_urls: RecursoPlaneacionItem[];
  ejecutada: boolean;
  created_at: string;
};

export type CrearPlaneacionPayload = {
  asignacion_id: string;
  fecha_clase: string;
  tema: string;
  objetivo_pedagogico?: string | null;
  recursos_urls: RecursoPlaneacionItem[];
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
};
