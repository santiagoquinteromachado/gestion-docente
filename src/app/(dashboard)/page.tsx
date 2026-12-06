import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { ConsolaDashboardClient } from '@/features/carga-academica/components/ConsolaDashboardClient';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
import { createClient } from '@/shared/supabase/server';
import {
  cambiarEstadoCargaAction,
  crearCargaAction,
  crearGrupoAction,
  importarEstudiantesAction,
  obtenerEstudiantesGrupoAction,
} from './actions';

function DashboardCargando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-6"
    >
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-xl bg-slate-200" />
        <div className="h-5 w-80 max-w-full rounded-xl bg-slate-200" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-36 rounded-2xl border border-slate-200 bg-white p-5" />
        <div className="h-36 rounded-2xl border border-slate-200 bg-white p-5" />
        <div className="h-36 rounded-2xl border border-slate-200 bg-white p-5" />
      </div>
      <p className="text-base font-medium text-slate-600">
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

  return (
    <ConsolaDashboardClient
      initialResumen={resumen}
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

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardCargando />}>
      <DashboardContenido />
    </Suspense>
  );
}
