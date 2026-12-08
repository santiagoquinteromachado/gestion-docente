import type { CantidadPeriodos } from '@/features/calificaciones/schemas/calificaciones.schema';
import type { ResumenMateriaPeriodo } from '@/features/calificaciones/services/calculoNotas';

export type ConfiguracionAcademicaDTO = {
  cantidad_periodos: CantidadPeriodos;
  nota_aprobatoria: number;
};

export type EstudianteCalificacionDTO = {
  id: string;
  numero_lista: number;
  nombre_completo: string;
};

export type ActividadEvaluativaDTO = {
  id: string;
  asignacion_id: string;
  periodo: number;
  nombre: string;
  porcentaje: number;
  fecha: string;
  created_at: string;
};

export type CalificacionDTO = {
  id: string;
  actividad_id: string;
  estudiante_id: string;
  nota: number;
  updated_at: string;
};

export type PlanillaPeriodoDTO = {
  configuracion: ConfiguracionAcademicaDTO;
  asignacionId: string;
  materia: string;
  grupoNombre: string;
  periodo: number;
  estudiantes: EstudianteCalificacionDTO[];
  actividades: ActividadEvaluativaDTO[];
  calificaciones: CalificacionDTO[];
  resumen: ResumenMateriaPeriodo;
};

export type AccionCalificacionesResultado<T> =
  | {
      ok: true;
      data: T;
      message?: string;
    }
  | {
      ok: false;
      error: string;
    };

export type CalificacionesAcciones = {
  obtenerPlanillaPeriodo: (input: {
    asignacion_id: string;
    periodo: number;
  }) => Promise<AccionCalificacionesResultado<PlanillaPeriodoDTO>>;
  crearActividadEvaluativa: (input: {
    asignacion_id: string;
    periodo: number;
    nombre: string;
    porcentaje: number;
    fecha: string;
  }) => Promise<AccionCalificacionesResultado<ActividadEvaluativaDTO>>;
  actualizarActividadEvaluativa: (input: {
    id: string;
    asignacion_id?: string;
    periodo: number;
    nombre: string;
    porcentaje: number;
    fecha: string;
  }) => Promise<AccionCalificacionesResultado<ActividadEvaluativaDTO>>;
  eliminarActividadEvaluativa: (input: {
    id: string;
    asignacion_id?: string;
  }) => Promise<AccionCalificacionesResultado<null>>;
  registrarCalificacion: (input: {
    asignacion_id?: string;
    actividad_id: string;
    estudiante_id: string;
    nota: number;
  }) => Promise<AccionCalificacionesResultado<CalificacionDTO>>;
  registrarCalificacionesLote: (input: {
    asignacion_id?: string;
    actividad_id: string;
    calificaciones: Array<{
      estudiante_id: string;
      nota: number;
    }>;
  }) => Promise<AccionCalificacionesResultado<CalificacionDTO[]>>;
  eliminarCalificacion: (input: {
    asignacion_id?: string;
    actividad_id: string;
    estudiante_id: string;
  }) => Promise<AccionCalificacionesResultado<null>>;
};
