import type { CategoriaObservacionUI } from '@/features/asistencia/components/types';

export type { CategoriaObservacionUI };

export type ObservacionBandejaEstudianteItem = {
  id: string;
  numero_lista: number;
  nombre_completo: string;
};

export type ObservacionBandejaCargaItem = {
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

export type ObservacionBandejaItem = {
  id: string;
  asignacion_id: string;
  estudiante_id: string;
  fecha: string;
  categoria: CategoriaObservacionUI;
  nota_rapida: string;
  detalle_formal: string | null;
  revisada_en_pc: boolean;
  anulada: boolean;
  created_at: string;
  estudiante: ObservacionBandejaEstudianteItem | null;
  carga: ObservacionBandejaCargaItem | null;
};

export type MateriaBandejaItem = {
  id: string;
  materia: string;
  color_hex: string;
  grupoNombre: string;
};

export type AccionBandejaResultado<T> =
  | {
      ok: true;
      data: T;
      message?: string;
    }
  | {
      ok: false;
      error: string;
    };

export type BandejaPcAcciones = {
  revisarObservacionPc: (input: {
    id: string;
    detalle_formal: string;
    revisada_en_pc: boolean;
    categoria?: CategoriaObservacionUI;
  }) => Promise<
    AccionBandejaResultado<{
      id: string;
      detalle_formal: string | null;
      revisada_en_pc: boolean;
      categoria: CategoriaObservacionUI;
    }>
  >;
  anularObservacion: (input: {
    id: string;
    motivo_anulacion: string;
  }) => Promise<
    AccionBandejaResultado<{
      id: string;
      anulada: boolean;
      motivo_anulacion: string | null;
    }>
  >;
  sugerirDetalleFormalIa: (input: {
    id: string;
    categoria?: CategoriaObservacionUI;
    borrador_actual?: string;
  }) => Promise<AccionBandejaResultado<{ sugerencia: string }>>;
};
