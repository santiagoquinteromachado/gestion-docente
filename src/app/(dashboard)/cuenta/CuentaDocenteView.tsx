import Link from 'next/link';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { DocenteAvatar } from '@/shared/ui/DocenteAvatar';
import { SyncStatusBadge } from '@/shared/ui/SyncStatusBadge';
import { LogoutButton } from '../LogoutButton';
import { guardarConfiguracionAcademicaAction } from './actions';
import {
  ConfiguracionAcademicaCard,
  type ConfiguracionAcademicaData,
} from './ConfiguracionAcademicaCard';
import { SyncManualButton } from './SyncManualButton';

type CuentaDocenteViewProps = {
  docenteEmail: string;
  gruposCount: number;
  materiasActivasCount: number;
  totalEstudiantes: number;
  configuracionAcademica: ConfiguracionAcademicaData;
};

export function CuentaDocenteView({
  docenteEmail,
  gruposCount,
  materiasActivasCount,
  totalEstudiantes,
  configuracionAcademica,
}: CuentaDocenteViewProps) {
  return (
    <main className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl md:py-section pb-24 md:pb-section">
      <div className="max-w-[480px] md:max-w-3xl mx-auto flex flex-col gap-gutter-xl md:gap-section">
        <header className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-md md:text-display-md text-light-on-surface">
            Cuenta docente
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Verifica tu perfil, administra tus grupos y controla la sincronización sin conexión.
          </p>
        </header>

        {/* Tarjeta del perfil */}
        <section className="bg-light-surface-container-low rounded-lg border border-light-outline-variant p-gutter-lg md:p-gutter-xl shadow-sm flex flex-wrap items-center justify-between gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg min-w-0">
            <DocenteAvatar
              email={docenteEmail}
              className="w-16 h-16 md:w-20 md:h-20 text-title-lg md:text-headline-md"
            />
            <div className="min-w-0 flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-title-lg md:text-headline-md text-light-on-surface truncate">
                Docente de primaria
              </h2>
              <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                {docenteEmail || 'Sesión activa'}
              </p>
              <span className="md:hidden self-start inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-sync-green-bg text-on-sync-green-bg">
                <AulaIcon name="verified" className="w-4 h-4 shrink-0" />
                <span className="font-label text-label-sm">Cuenta verificada</span>
              </span>
            </div>
          </div>

          <span className="hidden md:inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-sync-green-bg text-on-sync-green-bg shrink-0">
            <AulaIcon name="verified" className="w-4 h-4 shrink-0" />
            <span className="font-label text-label-sm">Cuenta verificada</span>
          </span>
        </section>

        {/* Lista de resumen y ajustes */}
        <section
          aria-label="Resumen y configuración"
          className="bg-light-surface-container-low rounded-lg border border-light-outline-variant divide-y divide-light-outline-variant shadow-sm"
        >
          {/* Fila 1: Grupos, materias y estudiantes */}
          <div className="p-gutter-lg md:p-gutter-xl flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md min-w-0">
              <span className="w-11 h-11 md:w-12 md:h-12 rounded-md bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                <AulaIcon name="groups" className="w-6 h-6" />
              </span>
              <div className="min-w-0">
                <h3 className="font-headline text-title-md md:text-title-lg text-light-on-surface">
                  Grupos y materias activas
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                  {gruposCount} {gruposCount === 1 ? 'grupo' : 'grupos'} ·{' '}
                  {materiasActivasCount}{' '}
                  {materiasActivasCount === 1
                    ? 'materia activa'
                    : 'materias activas'}{' '}
                  · {totalEstudiantes}{' '}
                  {totalEstudiantes === 1 ? 'estudiante' : 'estudiantes'}
                </p>
              </div>
            </div>

            <Link
              href="/gestion"
              className="min-h-12 inline-flex items-center justify-center shrink-0 px-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-label text-label-lg transition-colors duration-state-change"
            >
              Administrar
            </Link>
          </div>

          {/* Fila 2: Estado de sincronización y botón manual */}
          <div className="p-gutter-lg md:p-gutter-xl flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <h3 className="font-headline text-title-md md:text-title-lg text-light-on-surface">
                Respaldo y cola sin conexión
              </h3>
              <div className="pt-gutter-xs">
                <SyncStatusBadge />
              </div>
            </div>

            <SyncManualButton />
          </div>

          {/* Fila 3: Reportes y auditoría */}
          <div className="p-gutter-lg md:p-gutter-xl flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md min-w-0">
              <span className="w-11 h-11 md:w-12 md:h-12 rounded-md bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <AulaIcon name="clipboard_list" className="w-6 h-6" />
              </span>
              <div className="min-w-0">
                <h3 className="font-headline text-title-md md:text-title-lg text-light-on-surface">
                  Reportes y auditoría
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Consulta asistencias, observaciones, planeaciones y descarga CSV o imprime reportes.
                </p>
              </div>
            </div>

            <Link
              href="/auditoria"
              className="min-h-12 inline-flex items-center justify-center shrink-0 px-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-label text-label-lg transition-colors duration-state-change"
            >
              Abrir
            </Link>
          </div>

          {/* Fila 4: Modo claro AulaClara */}
          <div className="p-gutter-lg md:p-gutter-xl flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md min-w-0">
              <span className="w-11 h-11 md:w-12 md:h-12 rounded-md bg-light-surface-container text-light-primary flex items-center justify-center shrink-0">
                <AulaIcon name="school" className="w-6 h-6" />
              </span>
              <div className="min-w-0">
                <h3 className="font-headline text-title-md md:text-title-lg text-light-on-surface">
                  Modo claro AulaClara
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Contraste diurno optimizado para lectura rápida en salón iluminado.
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-light-secondary-container px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-secondary-container">
              Activo
            </span>
          </div>
        </section>

        {/* Configuración académica de periodos y nota aprobatoria */}
        <ConfiguracionAcademicaCard
          initialConfiguracion={configuracionAcademica}
          onGuardar={guardarConfiguracionAcademicaAction}
        />

        {/* Cerrar sesión */}
        <section className="flex md:justify-end">
          <LogoutButton />
        </section>
      </div>
    </main>
  );
}
