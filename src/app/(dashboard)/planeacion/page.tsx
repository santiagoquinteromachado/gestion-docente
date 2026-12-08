import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
import type {
  MateriaPlaneacionItem,
  PlaneacionItem,
} from '@/features/planeacion/components/types';
import { normalizarRecursosUrls } from '@/features/planeacion/schemas/planeacion.schema';
import { createPlaneacionService } from '@/features/planeacion/services/planeacion.service';
import { createClient } from '@/shared/supabase/server';
import { obtenerFechaAulaHoy } from '@/shared/utils/fechaAula';
import { PlaneacionBridge } from './PlaneacionBridge';

function PlaneacionCargando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 flex flex-col gap-gutter-lg max-w-[480px] md:max-w-5xl mx-auto w-full"
    >
      <div className="h-10 w-64 rounded-md bg-light-surface-container-high" />
      <div className="h-11 w-80 max-w-full rounded-full bg-light-surface-container-high" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
        <div className="h-52 rounded-xl border border-light-outline-variant bg-light-surface-container-low" />
        <div className="h-52 rounded-xl border border-light-outline-variant bg-light-surface-container-low" />
      </div>
      <p className="font-body text-body-md text-light-on-surface-variant">
        Cargando planeaciones de clase...
      </p>
    </div>
  );
}

async function PlaneacionContenido() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const planeacionService = createPlaneacionService(supabase);
  const cargaService = createCargaAcademicaService(supabase);

  const [planeacionesRaw, resumen] = await Promise.all([
    planeacionService.listarPlaneaciones(),
    cargaService.obtenerResumenDashboard(),
  ]);

  const initialPlaneaciones: PlaneacionItem[] = planeacionesRaw.map((item) => ({
    id: item.id,
    asignacion_id: item.asignacion_id,
    fecha_clase: item.fecha_clase,
    tema: item.tema,
    objetivo_pedagogico: item.objetivo_pedagogico,
    justificacion_ia: item.justificacion_ia ?? null,
    recursos_urls: normalizarRecursosUrls(item.recursos_urls),
    ejecutada: item.ejecutada,
    created_at: item.created_at,
    carga: item.carga
      ? {
          id: item.carga.id,
          materia: item.carga.materia,
          color_hex: item.carga.color_hex,
          activa: item.carga.activa,
          grupo: item.carga.grupo
            ? {
                id: item.carga.grupo.id,
                nombre: item.carga.grupo.nombre,
                anio_lectivo: item.carga.grupo.anio_lectivo,
              }
            : null,
        }
      : null,
  }));

  const fechaHoy = obtenerFechaAulaHoy();
  const anioActual = Number(fechaHoy.slice(0, 4));

  const materiasActivas: MateriaPlaneacionItem[] = resumen.cargas
    .filter((carga) => carga.activa)
    .map((carga) => ({
      id: carga.id,
      materia: carga.materia,
      color_hex: carga.color_hex,
      grupoNombre: carga.grupo?.nombre ?? 'Grupo',
      grupoId: carga.grupo_id,
      anioLectivo: carga.grupo?.anio_lectivo ?? anioActual,
    }));

  return (
    <PlaneacionBridge
      initialPlaneaciones={initialPlaneaciones}
      materiasActivas={materiasActivas}
      fechaHoy={fechaHoy}
    />
  );
}

export default function PlaneacionPage() {
  return (
    <Suspense fallback={<PlaneacionCargando />}>
      <PlaneacionContenido />
    </Suspense>
  );
}
