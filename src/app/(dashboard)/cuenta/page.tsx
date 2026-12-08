import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createCalificacionesService } from '@/features/calificaciones/services/calificaciones.service';
import { createCargaAcademicaService } from '@/features/carga-academica/services/carga-academica.service';
import { createClient } from '@/shared/supabase/server';
import { CuentaDocenteView } from './CuentaDocenteView';

function CuentaCargando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 max-w-[480px] md:max-w-3xl mx-auto w-full flex flex-col gap-gutter-xl"
    >
      <div className="h-9 w-48 rounded-md bg-light-surface-container-high" />
      <div className="h-28 rounded-lg border border-light-outline-variant bg-light-surface-container-low" />
      <div className="h-52 rounded-lg border border-light-outline-variant bg-light-surface-container-low" />
      <p className="font-body text-body-md text-light-on-surface-variant">
        Cargando datos de tu cuenta...
      </p>
    </div>
  );
}

async function CuentaContenido() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const cargaServicio = createCargaAcademicaService(supabase);
  const calificacionesServicio = createCalificacionesService(supabase);
  const [resumen, configuracionAcademica] = await Promise.all([
    cargaServicio.obtenerResumenDashboard(),
    calificacionesServicio.obtenerConfiguracionAcademica(),
  ]);

  const materiasActivasCount = resumen.cargas.filter((c) => c.activa).length;
  const totalEstudiantes = Object.values(
    resumen.conteoEstudiantesPorGrupo,
  ).reduce((acc, n) => acc + n, 0);

  return (
    <CuentaDocenteView
      docenteEmail={user.email ?? ''}
      gruposCount={resumen.grupos.length}
      materiasActivasCount={materiasActivasCount}
      totalEstudiantes={totalEstudiantes}
      configuracionAcademica={configuracionAcademica}
    />
  );
}

export default function CuentaPage() {
  return (
    <Suspense fallback={<CuentaCargando />}>
      <CuentaContenido />
    </Suspense>
  );
}
