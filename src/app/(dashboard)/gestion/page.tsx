import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import {
  GestionAulaClient,
  type TabGestion,
} from '@/features/carga-academica/components/GestionAulaClient';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
import { createClient } from '@/shared/supabase/server';
import {
  cambiarEstadoCargaAction,
  crearCargaAction,
  crearGrupoAction,
  importarEstudiantesAction,
  obtenerEstudiantesGrupoAction,
} from '../actions';

function normalizarTab(rawTab?: string): TabGestion | undefined {
  if (rawTab === 'grupos' || rawTab === 'estudiantes' || rawTab === 'materias') {
    return rawTab;
  }
  return undefined;
}

function GestionCargando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 flex flex-col gap-gutter-xl max-w-[480px] md:max-w-5xl mx-auto w-full"
    >
      <div className="flex flex-col gap-gutter-xs">
        <div className="h-9 w-52 rounded-md bg-light-surface-container-high" />
        <div className="h-5 w-80 max-w-full rounded-sm bg-light-surface-container-high" />
      </div>
      <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-3">
        <div className="h-12 rounded-md bg-light-surface-container-high" />
        <div className="h-12 rounded-md bg-light-surface-container-high" />
        <div className="h-12 rounded-md bg-light-surface-container-high" />
      </div>
      <p className="font-body text-body-md text-light-on-surface-variant">
        Cargando organización del aula...
      </p>
    </div>
  );
}

async function GestionContenido({ tabParam }: { tabParam?: string }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const servicio = createCargaAcademicaService(supabase);
  const resumen = await servicio.obtenerResumenDashboard();

  return (
    <GestionAulaClient
      initialResumen={resumen}
      initialTab={normalizarTab(tabParam)}
      acciones={{
        crearGrupo: crearGrupoAction,
        crearCarga: crearCargaAction,
        cambiarEstadoCarga: cambiarEstadoCargaAction,
        importarEstudiantes: importarEstudiantesAction,
        obtenerEstudiantesGrupo: obtenerEstudiantesGrupoAction,
      }}
    />
  );
}

export default async function GestionPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;

  return (
    <Suspense fallback={<GestionCargando />}>
      <GestionContenido tabParam={tab} />
    </Suspense>
  );
}
