'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type {
  CargaSalonInfo,
  EstudianteSalonItem,
  MateriaActivaChip,
  ObservacionSalonItem,
  SalonAcciones,
  TabSalon,
} from '@/features/asistencia/components/types';
import { VistaSalonClase } from '@/features/asistencia/components/VistaSalonClase';
import { GuardarPaseListaSchema } from '@/features/asistencia/schemas/asistencia.schema';
import { encolarAsistenciaOffline } from '@/features/asistencia/services/asistencia.service';
import type {
  CalificacionesAcciones,
  PlanillaPeriodoDTO,
} from '@/features/calificaciones/components/types';
import { ObservacionSchema } from '@/features/observador/schemas/observacion.schema';
import {
  encolarAnulacionObservacionOffline,
  encolarObservacionRapidaOffline,
} from '@/features/observador/services/observador.service';
import {
  actualizarActividadEvaluativaAction,
  anularObservacionAction,
  crearActividadEvaluativaAction,
  crearObservacionRapidaAction,
  eliminarActividadEvaluativaAction,
  eliminarCalificacionAction,
  guardarPaseListaAction,
  obtenerPlanillaPeriodoAction,
  registrarAsistenciaEstudianteAction,
  registrarCalificacionAction,
  registrarCalificacionesLoteAction,
} from './actions';

function estaNavegadorOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function esErrorDeRed(error: unknown): boolean {
  if (estaNavegadorOffline()) {
    return true;
  }

  if (error instanceof TypeError) {
    return true;
  }

  if (error instanceof Error) {
    const mensaje = error.message.toLowerCase();
    return (
      mensaje.includes('failed to fetch') ||
      mensaje.includes('networkerror') ||
      mensaje.includes('network request failed') ||
      mensaje.includes('load failed') ||
      mensaje.includes('internet disconnected') ||
      mensaje.includes('fetch')
    );
  }

  return false;
}

type SalonClaseBridgeProps = {
  carga: CargaSalonInfo;
  fecha: string;
  materiasActivas: MateriaActivaChip[];
  initialEstudiantes: EstudianteSalonItem[];
  initialObservaciones: ObservacionSalonItem[];
  initialTab: TabSalon;
  calificacionesDisponibles: boolean;
  initialPlanilla: PlanillaPeriodoDTO;
};

export function SalonClaseBridge({
  carga,
  fecha,
  materiasActivas,
  initialEstudiantes,
  initialObservaciones,
  initialTab,
  calificacionesDisponibles,
  initialPlanilla,
}: SalonClaseBridgeProps) {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleQueueFlushed = () => {
      router.refresh();
    };

    window.addEventListener('gd:offline-queue-flushed', handleQueueFlushed);
    return () => {
      window.removeEventListener(
        'gd:offline-queue-flushed',
        handleQueueFlushed,
      );
    };
  }, [router]);

  const acciones: SalonAcciones = {
    async registrarAsistenciaEstudiante(input) {
      const encolarLocal = async () => {
        const encolado = await encolarAsistenciaOffline(input);
        if (!encolado) {
          return {
            ok: false as const,
            error: 'No fue posible guardar la asistencia en este dispositivo.',
          };
        }
        return {
          ok: true as const,
          data: null,
          modoOffline: true,
        };
      };

      if (estaNavegadorOffline()) {
        try {
          return await encolarLocal();
        } catch (error) {
          return {
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : 'No fue posible encolar la asistencia.',
          };
        }
      }

      try {
        return await registrarAsistenciaEstudianteAction(input);
      } catch (error) {
        if (esErrorDeRed(error)) {
          try {
            return await encolarLocal();
          } catch (queueError) {
            return {
              ok: false,
              error:
                queueError instanceof Error
                  ? queueError.message
                  : 'No fue posible encolar la asistencia.',
            };
          }
        }

        return {
          ok: false,
          error: 'No fue posible registrar la asistencia. Intenta de nuevo.',
        };
      }
    },

    async guardarPaseLista(input) {
      const parsed = GuardarPaseListaSchema.safeParse(input);
      if (!parsed.success) {
        return {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Revisa los datos del pase de lista.',
        };
      }

      const encolarLoteLocal = async () => {
        for (const registro of parsed.data.registros) {
          await encolarAsistenciaOffline({
            asignacion_id: parsed.data.asignacion_id,
            estudiante_id: registro.estudiante_id,
            fecha: parsed.data.fecha,
            estado: registro.estado,
            observacion_excusa: registro.observacion_excusa ?? null,
          });
        }
        return {
          ok: true as const,
          data: { guardados: parsed.data.registros.length },
          modoOffline: true,
        };
      };

      if (estaNavegadorOffline()) {
        try {
          return await encolarLoteLocal();
        } catch (error) {
          return {
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : 'No fue posible guardar el pase de lista en el celular.',
          };
        }
      }

      try {
        return await guardarPaseListaAction(parsed.data);
      } catch (error) {
        if (esErrorDeRed(error)) {
          try {
            return await encolarLoteLocal();
          } catch (queueError) {
            return {
              ok: false,
              error:
                queueError instanceof Error
                  ? queueError.message
                  : 'No fue posible guardar el pase de lista en el celular.',
            };
          }
        }

        return {
          ok: false,
          error: 'No fue posible guardar el pase de lista. Intenta de nuevo.',
        };
      }
    },

    async crearObservacionRapida(input) {
      const parsed = ObservacionSchema.safeParse(input);
      if (!parsed.success) {
        return {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            'Revisa los datos de la observación.',
        };
      }

      const encolarObservacionLocal = async () => {
        const idGenerado = await encolarObservacionRapidaOffline(parsed.data);
        if (!idGenerado) {
          return {
            ok: false as const,
            error: 'No fue posible guardar la observación en este dispositivo.',
          };
        }

        return {
          ok: true as const,
          data: {
            id: idGenerado,
            asignacion_id: parsed.data.asignacion_id,
            estudiante_id: parsed.data.estudiante_id,
            fecha: parsed.data.fecha,
            categoria: parsed.data.categoria,
            nota_rapida: parsed.data.nota_rapida,
            anulada: false,
            motivo_anulacion: null,
            created_at: new Date().toISOString(),
          },
          modoOffline: true,
        };
      };

      if (estaNavegadorOffline()) {
        try {
          return await encolarObservacionLocal();
        } catch (error) {
          return {
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : 'No fue posible guardar la observación en el celular.',
          };
        }
      }

      try {
        return await crearObservacionRapidaAction(parsed.data);
      } catch (error) {
        if (esErrorDeRed(error)) {
          try {
            return await encolarObservacionLocal();
          } catch (queueError) {
            return {
              ok: false,
              error:
                queueError instanceof Error
                  ? queueError.message
                  : 'No fue posible guardar la observación en el celular.',
            };
          }
        }

        return {
          ok: false,
          error: 'No fue posible guardar la observación. Intenta de nuevo.',
        };
      }
    },

    async anularObservacion(asignacionId, input) {
      const encolarAnulacionLocal = async () => {
        const encolado = await encolarAnulacionObservacionOffline(input);
        if (!encolado) {
          return {
            ok: false as const,
            error: 'No fue posible guardar la anulación en este dispositivo.',
          };
        }

        return {
          ok: true as const,
          data: {
            id: input.id,
            anulada: true,
            motivo_anulacion: input.motivo_anulacion,
          },
          modoOffline: true,
        };
      };

      if (estaNavegadorOffline()) {
        try {
          return await encolarAnulacionLocal();
        } catch (error) {
          return {
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : 'No fue posible anular la observación en el celular.',
          };
        }
      }

      try {
        return await anularObservacionAction(asignacionId, input);
      } catch (error) {
        if (esErrorDeRed(error)) {
          try {
            return await encolarAnulacionLocal();
          } catch (queueError) {
            return {
              ok: false,
              error:
                queueError instanceof Error
                  ? queueError.message
                  : 'No fue posible anular la observación en el celular.',
            };
          }
        }

        return {
          ok: false,
          error: 'No fue posible anular la observación. Intenta de nuevo.',
        };
      }
    },
  };

  const calificacionesAcciones: CalificacionesAcciones = {
    obtenerPlanillaPeriodo: obtenerPlanillaPeriodoAction,
    crearActividadEvaluativa: crearActividadEvaluativaAction,
    actualizarActividadEvaluativa: actualizarActividadEvaluativaAction,
    eliminarActividadEvaluativa: eliminarActividadEvaluativaAction,
    registrarCalificacion: registrarCalificacionAction,
    registrarCalificacionesLote: registrarCalificacionesLoteAction,
    eliminarCalificacion: eliminarCalificacionAction,
  };

  return (
    <VistaSalonClase
      carga={carga}
      fecha={fecha}
      materiasActivas={materiasActivas}
      initialEstudiantes={initialEstudiantes}
      initialObservaciones={initialObservaciones}
      acciones={acciones}
      initialTab={initialTab}
      calificacionesDisponibles={calificacionesDisponibles}
      initialPlanilla={initialPlanilla}
      calificacionesAcciones={calificacionesAcciones}
    />
  );
}
