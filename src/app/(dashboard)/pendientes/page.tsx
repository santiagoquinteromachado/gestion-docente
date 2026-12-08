import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
import { BandejaRevisionPcView } from '@/features/observador/components/BandejaRevisionPcView';
import type {
  MateriaBandejaItem,
  ObservacionBandejaItem,
} from '@/features/observador/components/types';
import { createObservadorService } from '@/features/observador/services/observador.service';
import { createClient } from '@/shared/supabase/server';
import {
  anularObservacionBandejaAction,
  revisarObservacionPcAction,
  sugerirDetalleFormalIaAction,
} from './actions';

function PendientesCargando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 flex flex-col gap-gutter-lg max-w-[480px] md:max-w-5xl mx-auto w-full"
    >
      <div className="h-10 w-64 rounded-md bg-light-surface-container-high" />
      <div className="h-12 w-72 rounded-full bg-light-surface-container-high" />
      <div className="h-48 rounded-xl border border-light-outline-variant bg-light-surface-container-low" />
      <p className="font-body text-body-md text-light-on-surface-variant">
        Cargando bandeja de observaciones...
      </p>
    </div>
  );
}

async function PendientesContenido({
  seleccionar,
}: {
  seleccionar?: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const observadorService = createObservadorService(supabase);
  const cargaService = createCargaAcademicaService(supabase);

  const [bandeja, resumen] = await Promise.all([
    observadorService.obtenerBandejaObservaciones({ solo_pendientes: false }),
    cargaService.obtenerResumenDashboard(),
  ]);

  const observaciones: ObservacionBandejaItem[] = bandeja.observaciones.map(
    (obs) => ({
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
    }),
  );

  const materiasActivas: MateriaBandejaItem[] = resumen.cargas
    .filter((carga) => carga.activa)
    .map((carga) => ({
      id: carga.id,
      materia: carga.materia,
      color_hex: carga.color_hex,
      grupoNombre: carga.grupo?.nombre ?? 'Grupo',
    }));

  return (
    <BandejaRevisionPcView
      initialObservaciones={observaciones}
      materiasActivas={materiasActivas}
      selectedId={seleccionar}
      acciones={{
        revisarObservacionPc: revisarObservacionPcAction,
        anularObservacion: anularObservacionBandejaAction,
        sugerirDetalleFormalIa: sugerirDetalleFormalIaAction,
      }}
    />
  );
}

export default async function PendientesPage({
  searchParams,
}: {
  searchParams: Promise<{ seleccionar?: string }>;
}) {
  const { seleccionar } = await searchParams;

  return (
    <Suspense fallback={<PendientesCargando />}>
      <PendientesContenido seleccionar={seleccionar} />
    </Suspense>
  );
}
