import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type {
  MateriaActivaChip,
  ObservacionSalonItem,
} from '@/features/asistencia/components/types';
import { createAsistenciaService } from '@/features/asistencia/services/asistencia.service';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
import { createObservadorService } from '@/features/observador/services/observador.service';
import { createClient } from '@/shared/supabase/server';
import {
  esFechaAulaValida,
  obtenerFechaAulaHoy,
} from '@/shared/utils/fechaAula';
import { SalonClaseBridge } from './SalonClaseBridge';

function SalonCargando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-w-0 max-w-[480px] md:max-w-4xl mx-auto w-full px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg"
    >
      <div className="h-14 rounded-lg bg-light-surface-container-high" />
      <div className="h-10 rounded-full bg-light-surface-container-high w-72 max-w-full" />
      <div className="flex flex-col gap-gutter-sm">
        <div className="h-24 rounded-lg border border-light-outline-variant bg-light-surface-container-low" />
        <div className="h-24 rounded-lg border border-light-outline-variant bg-light-surface-container-low" />
        <div className="h-24 rounded-lg border border-light-outline-variant bg-light-surface-container-low" />
      </div>
      <p className="font-body text-body-md text-light-on-surface-variant">
        Cargando salón de clase...
      </p>
    </div>
  );
}

function ErrorSalonCard() {
  return (
    <main className="flex-1 min-w-0 px-page-margin py-section flex items-center justify-center">
      <div className="w-full max-w-lg rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h1 className="font-headline text-headline-md text-light-on-surface">
          No fue posible abrir este salón
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant">
          La materia solicitada no existe, no está disponible en tu cuenta o el enlace no es válido.
        </p>
        <div>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary transition-opacity duration-state-change hover:opacity-95"
          >
            Volver a Inicio
          </Link>
        </div>
      </div>
    </main>
  );
}

async function SalonContenido({
  asignacionId,
  fechaParam,
}: {
  asignacionId: string;
  fechaParam?: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const fechaOperativa =
    fechaParam && esFechaAulaValida(fechaParam)
      ? fechaParam
      : obtenerFechaAulaHoy();

  const asistenciaService = createAsistenciaService(supabase);
  const observadorService = createObservadorService(supabase);
  const cargaService = createCargaAcademicaService(supabase);

  let contexto;
  let observacionesRaw;
  let resumenDashboard;

  try {
    [contexto, observacionesRaw, resumenDashboard] = await Promise.all([
      asistenciaService.obtenerContextoSalon(asignacionId, fechaOperativa),
      observadorService.listarObservacionesDelDia(asignacionId, fechaOperativa),
      cargaService.obtenerResumenDashboard(),
    ]);
  } catch {
    return <ErrorSalonCard />;
  }

  const cargaInfo = {
    id: contexto.carga.id,
    grupo_id: contexto.carga.grupo_id,
    materia: contexto.carga.materia,
    color_hex: contexto.carga.color_hex,
    grupo: contexto.carga.grupo,
  };

  const materiasActivas: MateriaActivaChip[] = resumenDashboard.cargas
    .filter((c) => c.activa)
    .map((c) => ({
      id: c.id,
      materia: c.materia,
      color_hex: c.color_hex,
      grupoNombre: c.grupo?.nombre ?? 'Grupo',
    }));

  const observaciones: ObservacionSalonItem[] = observacionesRaw.map((obs) => ({
    id: obs.id,
    asignacion_id: obs.asignacion_id,
    estudiante_id: obs.estudiante_id,
    fecha: obs.fecha,
    categoria: obs.categoria,
    nota_rapida: obs.nota_rapida,
    anulada: obs.anulada,
    motivo_anulacion: obs.motivo_anulacion,
    created_at: obs.created_at,
  }));

  return (
    <SalonClaseBridge
      carga={cargaInfo}
      fecha={contexto.fecha}
      materiasActivas={materiasActivas}
      initialEstudiantes={contexto.estudiantes}
      initialObservaciones={observaciones}
    />
  );
}

export default async function SalonClasePage({
  params,
  searchParams,
}: {
  params: Promise<{ asignacionId: string }>;
  searchParams: Promise<{ fecha?: string }>;
}) {
  const { asignacionId } = await params;
  const { fecha } = await searchParams;

  return (
    <Suspense fallback={<SalonCargando />}>
      <SalonContenido asignacionId={asignacionId} fechaParam={fecha} />
    </Suspense>
  );
}
