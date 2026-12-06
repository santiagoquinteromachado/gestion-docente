import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ObservacionSalonItem } from '@/features/asistencia/components/types';
import { createAsistenciaService } from '@/features/asistencia/services/asistencia.service';
import { createObservadorService } from '@/features/observador/services/observador.service';
import { createClient } from '@/shared/supabase/server';
import {
  esFechaAulaValida,
  obtenerFechaAulaHoy,
} from '@/shared/utils/fechaAula';
import { SalonClaseBridge } from './SalonClaseBridge';

function SalonCargando() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <div className="h-12 w-36 rounded-xl bg-slate-200" />
      <div className="h-44 rounded-2xl border border-slate-200 bg-white p-5" />
      <div className="space-y-3">
        <div className="h-28 rounded-2xl border border-slate-200 bg-white p-4" />
        <div className="h-28 rounded-2xl border border-slate-200 bg-white p-4" />
        <div className="h-28 rounded-2xl border border-slate-200 bg-white p-4" />
      </div>
      <p className="text-base font-medium text-slate-600">
        Cargando salón de clase...
      </p>
    </div>
  );
}

function ErrorSalonCard() {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <h1 className="text-2xl font-bold text-slate-900">
        No fue posible abrir este salón
      </h1>
      <p className="mt-2 text-base text-slate-600">
        La materia solicitada no existe, no está disponible en tu cuenta o el enlace no es válido.
      </p>
      <div className="mt-6">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#3B82F6] px-5 text-base font-semibold text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
        >
          Volver a Mis Clases
        </Link>
      </div>
    </div>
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

  let contexto;
  let observacionesRaw;

  try {
    [contexto, observacionesRaw] = await Promise.all([
      asistenciaService.obtenerContextoSalon(asignacionId, fechaOperativa),
      observadorService.listarObservacionesDelDia(asignacionId, fechaOperativa),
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
