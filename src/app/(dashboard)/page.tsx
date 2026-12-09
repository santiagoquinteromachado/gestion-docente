import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { ConsolaDashboardClient } from '@/features/carga-academica/components/ConsolaDashboardClient';
import { createCalificacionesService } from '@/features/calificaciones/services/calificaciones.service';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
import type { ObservacionBandejaItem } from '@/features/observador/components/types';
import { createObservadorService } from '@/features/observador/services/observador.service';
import { createClient } from '@/shared/supabase/server';
import { obtenerFechaAulaHoy } from '@/shared/utils/fechaAula';

function DashboardCargando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 flex flex-col gap-section max-w-[480px] md:max-w-5xl mx-auto w-full"
    >
      <div className="flex flex-col gap-gutter-xs">
        <div className="h-4 w-44 rounded-sm bg-light-surface-container-high" />
        <div className="h-10 w-56 rounded-md bg-light-surface-container-high" />
      </div>
      <div className="grid grid-cols-2 gap-gutter-md">
        <div className="h-36 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg" />
        <div className="h-36 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg" />
      </div>
      <p className="font-body text-body-md text-light-on-surface-variant">
        Cargando tus grupos y materias...
      </p>
    </div>
  );
}

async function DashboardContenido() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const cargaServicio = createCargaAcademicaService(supabase);
  const observadorServicio = createObservadorService(supabase);
  const calificacionesServicio = createCalificacionesService(supabase);

  const [resumen, bandeja] = await Promise.all([
    cargaServicio.obtenerResumenDashboard(),
    observadorServicio.obtenerBandejaObservaciones({ solo_pendientes: true }),
  ]);

  const idsCargasActivas = resumen.cargas
    .filter((c) => c.activa)
    .map((c) => c.id);
  const resumenCalificacionesPorAsignacion =
    await calificacionesServicio.obtenerResumenDashboardPorAsignacion(
      idsCargasActivas,
    );

  const observacionesPendientes: ObservacionBandejaItem[] =
    bandeja.observaciones.map((obs) => ({
      id: obs.id,
      asignacion_id: obs.asignacion_id,
      estudiante_id: obs.estudiante_id,
      fecha: obs.fecha,
      categoria: obs.categoria,
      nota_rapida: obs.nota_rapida,
      detalle_formal: obs.detalle_formal,
      revisada_en_pc: obs.revisada_en_pc,
      anulada: obs.anulada,
      created_at: obs.created_at,
      estudiante: obs.estudiante
        ? {
            id: obs.estudiante.id,
            numero_lista: obs.estudiante.numero_lista,
            nombre_completo: obs.estudiante.nombre_completo,
          }
        : null,
      carga: obs.carga
        ? {
            id: obs.carga.id,
            materia: obs.carga.materia,
            color_hex: obs.carga.color_hex,
            activa: obs.carga.activa,
            grupo: obs.carga.grupo
              ? {
                  id: obs.carga.grupo.id,
                  nombre: obs.carga.grupo.nombre,
                  anio_lectivo: obs.carga.grupo.anio_lectivo,
                }
              : null,
          }
        : null,
    }));

  const fechaOperativa = obtenerFechaAulaHoy();

  return (
    <ConsolaDashboardClient
      initialResumen={resumen}
      docenteEmail={user.email ?? ''}
      fechaOperativa={fechaOperativa}
      observacionesPendientes={observacionesPendientes}
      totalPendientes={bandeja.totalPendientes}
      resumenCalificacionesPorAsignacion={resumenCalificacionesPorAsignacion}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardCargando />}>
      <DashboardContenido />
    </Suspense>
  );
}
