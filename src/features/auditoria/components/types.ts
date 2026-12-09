import type { RecursoPlaneacionMixto } from '@/features/planeacion/schemas/planeacion.schema';
import type { FiltroAuditoriaInput } from '../schemas/auditoria.schema';
import type {
  MetricasAuditoria,
  MetricasCalificacionesAuditoria,
} from '../services/csvExport';

export type JsonSerializable =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonSerializable | undefined }
  | JsonSerializable[];

export type GrupoAuditoriaDTO = {
  id: string;
  nombre: string;
  anio_lectivo: number;
};

export type CargaAuditoriaDTO = {
  id: string;
  grupo_id: string;
  materia: string;
  color_hex: string;
  activa: boolean;
  grupo: GrupoAuditoriaDTO | null;
};

export type EstudianteAuditoriaDTO = {
  id: string;
  grupo_id: string;
  numero_lista: number;
  nombre_completo: string;
  activo: boolean;
};

export type CatalogosAuditoriaDTO = {
  grupos: GrupoAuditoriaDTO[];
  cargas: CargaAuditoriaDTO[];
  estudiantes: EstudianteAuditoriaDTO[];
};

export type AuditoriaEstudianteJoinDTO = {
  id: string;
  numero_lista: number;
  nombre_completo: string;
  grupo_id: string;
};

export type AuditoriaCargaJoinDTO = {
  id: string;
  materia: string;
  color_hex: string;
  grupo_id: string;
  grupo: GrupoAuditoriaDTO | null;
};

export type AsistenciaAuditoriaDTO = {
  id: string;
  fecha: string;
  estado: string;
  observacion_excusa: string | null;
  estudiante: AuditoriaEstudianteJoinDTO | null;
  carga: AuditoriaCargaJoinDTO | null;
};

export type ObservacionAuditoriaDTO = {
  id: string;
  fecha: string;
  categoria: string;
  nota_rapida: string;
  detalle_formal: string | null;
  revisada_en_pc: boolean;
  anulada: boolean;
  motivo_anulacion: string | null;
  estudiante: AuditoriaEstudianteJoinDTO | null;
  carga: AuditoriaCargaJoinDTO | null;
};

export type PlaneacionAuditoriaDTO = {
  id: string;
  fecha_clase: string;
  tema: string;
  objetivo_pedagogico: string | null;
  ejecutada: boolean;
  recursos_urls: JsonSerializable;
  recursos: RecursoPlaneacionMixto[];
  carga: AuditoriaCargaJoinDTO | null;
};

export type ActividadAuditoriaJoinDTO = {
  id: string;
  asignacion_id: string;
  periodo: number;
  nombre: string;
  porcentaje: number;
  fecha: string;
};

export type EstadoDesempenoAuditoriaDTO = 'Aprobado' | 'En riesgo';

export type CalificacionAuditoriaDTO = {
  id: string;
  actividad_id: string;
  estudiante_id: string;
  nota: number;
  updated_at: string;
  nota_aprobatoria: number;
  estado_desempeno: EstadoDesempenoAuditoriaDTO;
  estudiante: AuditoriaEstudianteJoinDTO | null;
  actividad: ActividadAuditoriaJoinDTO | null;
  carga: AuditoriaCargaJoinDTO | null;
};

export type ReporteAuditoriaDTO = {
  filtros: FiltroAuditoriaInput;
  catalogos: CatalogosAuditoriaDTO;
  metricas: MetricasAuditoria;
  asistencias: AsistenciaAuditoriaDTO[];
  observaciones: ObservacionAuditoriaDTO[];
  planeaciones: PlaneacionAuditoriaDTO[];
  calificaciones: CalificacionAuditoriaDTO[];
  metricasCalificaciones: MetricasCalificacionesAuditoria;
  calificacionesDisponibles: boolean;
  notaAprobatoria: number;
};

export type AccionAuditoriaResultado<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: string;
    };
