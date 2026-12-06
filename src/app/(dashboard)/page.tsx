import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { ConsolaDashboardClient } from '@/features/carga-academica/components/ConsolaDashboardClient';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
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

  const servicio = createCargaAcademicaService(supabase);
  const resumen = await servicio.obtenerResumenDashboard();
  const fechaOperativa = obtenerFechaAulaHoy();

  return (
    <ConsolaDashboardClient
      initialResumen={resumen}
      docenteEmail={user.email ?? ''}
      fechaOperativa={fechaOperativa}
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
