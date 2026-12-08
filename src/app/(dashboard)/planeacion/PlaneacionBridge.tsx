'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PlaneacionView } from '@/features/planeacion/components/PlaneacionView';
import type {
  MateriaPlaneacionItem,
  PlaneacionAcciones,
  PlaneacionItem,
} from '@/features/planeacion/components/types';
import type { RecursoStorageGuia } from '@/features/planeacion/schemas/planeacion.schema';
import { encolarEjecucionPlaneacionOffline } from '@/features/planeacion/services/planeacion.service';
import {
  actualizarPlaneacionAction,
  cambiarEjecucionPlaneacionAction,
  crearPlaneacionAction,
  eliminarGuiaPlaneacionAction,
  eliminarPlaneacionAction,
  generarJustificacionIaAction,
  obtenerUrlFirmadaGuiaAction,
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

type ApiSubirGuiaRespuesta =
  | {
      ok: true;
      data: {
        planeacionId: string;
        recurso: RecursoStorageGuia;
      };
    }
  | {
      ok: false;
      error?: string;
    };

type PlaneacionBridgeProps = {
  initialPlaneaciones: PlaneacionItem[];
  materiasActivas: MateriaPlaneacionItem[];
  fechaHoy: string;
};

export function PlaneacionBridge({
  initialPlaneaciones,
  materiasActivas,
  fechaHoy,
}: PlaneacionBridgeProps) {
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

  const acciones: PlaneacionAcciones = {
    crearPlaneacion: crearPlaneacionAction,
    actualizarPlaneacion: actualizarPlaneacionAction,
    eliminarPlaneacion: eliminarPlaneacionAction,

    async cambiarEjecucionPlaneacion(input) {
      const encolarLocal = async () => {
        const encolado = await encolarEjecucionPlaneacionOffline(input);
        if (!encolado) {
          return {
            ok: false as const,
            error:
              'No fue posible guardar el estado de ejecución en este dispositivo.',
          };
        }

        return {
          ok: true as const,
          data: {
            id: input.id,
            ejecutada: input.ejecutada,
          },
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
                : 'No fue posible encolar el cambio de estado.',
          };
        }
      }

      try {
        return await cambiarEjecucionPlaneacionAction(input);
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
                  : 'No fue posible encolar el cambio de estado.',
            };
          }
        }

        return {
          ok: false,
          error: 'No fue posible actualizar el estado de la planeación.',
        };
      }
    },

    async subirGuiaPlaneacion(input) {
      if (estaNavegadorOffline()) {
        return {
          ok: false,
          error:
            'Necesitas conexión a internet para subir guías adjuntas.',
        };
      }

      const formData = new FormData();
      formData.append('planeacionId', input.planeacionId);
      formData.append('archivo', input.archivo);

      try {
        const response = await fetch('/api/planeacion/guias', {
          method: 'POST',
          body: formData,
        });

        const contentType = response.headers.get('content-type') ?? '';
        if (response.redirected || !contentType.includes('application/json')) {
          return {
            ok: false,
            error: 'Tu sesión expiró. Inicia sesión nuevamente.',
          };
        }

        const payload = (await response.json()) as ApiSubirGuiaRespuesta;
        if (!response.ok || !payload.ok) {
          return {
            ok: false,
            error:
              !payload.ok && payload.error
                ? payload.error
                : 'No fue posible subir la guía adjunta. Intenta de nuevo.',
          };
        }

        return {
          ok: true,
          data: payload.data,
          message: 'Guía adjunta subida correctamente.',
        };
      } catch (error) {
        if (esErrorDeRed(error)) {
          return {
            ok: false,
            error:
              'Sin conexión estable para subir la guía. Verifica tu internet e intenta de nuevo.',
          };
        }

        return {
          ok: false,
          error: 'No fue posible subir la guía adjunta. Intenta de nuevo.',
        };
      }
    },

    async obtenerUrlFirmadaGuia(input) {
      if (estaNavegadorOffline()) {
        return {
          ok: false,
          error: 'Necesitas conexión a internet para abrir esta guía privada.',
        };
      }

      try {
        return await obtenerUrlFirmadaGuiaAction(input);
      } catch {
        return {
          ok: false,
          error: 'No fue posible abrir la guía adjunta. Intenta de nuevo.',
        };
      }
    },

    async eliminarGuiaPlaneacion(input) {
      if (estaNavegadorOffline()) {
        return {
          ok: false,
          error: 'Necesitas conexión a internet para quitar esta guía.',
        };
      }

      try {
        return await eliminarGuiaPlaneacionAction(input);
      } catch {
        return {
          ok: false,
          error: 'No fue posible eliminar la guía adjunta. Intenta de nuevo.',
        };
      }
    },

    generarJustificacionIa: generarJustificacionIaAction,
  };

  return (
    <PlaneacionView
      initialPlaneaciones={initialPlaneaciones}
      materiasActivas={materiasActivas}
      fechaHoy={fechaHoy}
      acciones={acciones}
    />
  );
}
