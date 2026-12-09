'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BandejaPendientesPanel } from '@/features/observador/components/BandejaPendientesPanel';
import type { ObservacionBandejaItem } from '@/features/observador/components/types';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { DocenteAvatar } from '@/shared/ui/DocenteAvatar';
import { SyncStatusBadge } from '@/shared/ui/SyncStatusBadge';
import {
  formatearFechaAulaLegible,
  obtenerFechaAulaHoy,
} from '@/shared/utils/fechaAula';
import { EstadoVacioOnboarding } from './EstadoVacioOnboarding';
import { TarjetaCargaAcademica } from './TarjetaCargaAcademica';
import type {
  ResumenCalificacionTarjeta,
  ResumenDashboardData,
} from './types';

const BANDEJA_OCULTA_STORAGE_KEY = 'gd_bandeja_inicio_oculta';

function capitalizar(texto: string): string {
  if (texto.length === 0) return texto;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type ConsolaDashboardClientProps = {
  initialResumen: ResumenDashboardData;
  docenteEmail: string;
  fechaOperativa?: string;
  observacionesPendientes?: ObservacionBandejaItem[];
  totalPendientes?: number;
  resumenCalificacionesPorAsignacion?: Record<
    string,
    ResumenCalificacionTarjeta
  >;
};

export function ConsolaDashboardClient({
  initialResumen,
  docenteEmail,
  fechaOperativa,
  observacionesPendientes = [],
  totalPendientes = 0,
  resumenCalificacionesPorAsignacion = {},
}: ConsolaDashboardClientProps) {
  const [bandejaOculta, setBandejaOculta] = useState(false);

  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const guardado = window.localStorage.getItem(
          BANDEJA_OCULTA_STORAGE_KEY,
        );
        setBandejaOculta(guardado === 'true');
      } catch {
        // Modo privado o almacenamiento restringido: mantener bandeja visible
      }
    };

    const frameId = window.requestAnimationFrame(syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  function ocultarBandeja() {
    setBandejaOculta(true);
    try {
      window.localStorage.setItem(BANDEJA_OCULTA_STORAGE_KEY, 'true');
    } catch {
      // Ignorar errores de almacenamiento en cliente
    }
  }

  function mostrarBandeja() {
    setBandejaOculta(false);
    try {
      window.localStorage.removeItem(BANDEJA_OCULTA_STORAGE_KEY);
    } catch {
      // Ignorar errores de almacenamiento en cliente
    }
  }

  const cargasActivas = initialResumen.cargas.filter((c) => c.activa);
  const cargasArchivadasCount =
    initialResumen.cargas.length - cargasActivas.length;
  const totalEstudiantes = Object.values(
    initialResumen.conteoEstudiantesPorGrupo,
  ).reduce((acc, n) => acc + n, 0);

  const fechaHoy = fechaOperativa ?? obtenerFechaAulaHoy();
  const fechaLegible = capitalizar(formatearFechaAulaLegible(fechaHoy));
  const hayPendientes = totalPendientes > 0;
  const textoPendientesMovil = hayPendientes
    ? `${totalPendientes} ${
        totalPendientes === 1
          ? 'pendiente de formalizar'
          : 'pendientes de formalizar'
      }`
    : 'Bandeja de pendientes al día';

  return (
    <div className="flex-1 min-w-0 lg:flex lg:items-stretch">
      <main className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 md:pb-section flex flex-col gap-section max-w-[480px] md:max-w-4xl lg:max-w-none mx-auto w-full">
        {/* Cabecera móvil */}
        <header className="flex md:hidden items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <p className="font-label text-label-sm text-light-on-surface-variant truncate">
              {fechaLegible}
            </p>
            <h1 className="font-headline text-display-md-mobile text-light-on-surface">
              Hola, Profe
            </h1>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <SyncStatusBadge />
            <Link
              href="/cuenta"
              aria-label="Ir a Cuenta"
              className="rounded-full"
            >
              <DocenteAvatar email={docenteEmail} className="w-10 h-10 text-label-sm" />
            </Link>
          </div>
        </header>

        {/* Cabecera escritorio */}
        <header className="hidden md:flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              {fechaLegible}
            </p>
            <h1 className="font-headline text-display-md text-light-on-surface">
              Hola, Profe
            </h1>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            {bandejaOculta ? (
              <button
                type="button"
                onClick={mostrarBandeja}
                className={`hidden lg:inline-flex min-h-[44px] items-center gap-gutter-xs rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change ${
                  hayPendientes
                    ? 'border-pending-amber/40 bg-pending-amber-bg text-on-pending-amber-bg hover:opacity-95'
                    : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                <AulaIcon name="inbox" className="w-4 h-4 shrink-0" />
                <span>Mostrar bandeja</span>
                {hayPendientes ? (
                  <span className="rounded-full bg-light-surface-container-low px-1.5 py-0.5 font-mono text-mono-sm font-semibold tabular-nums">
                    {totalPendientes}
                  </span>
                ) : null}
              </button>
            ) : null}
            <SyncStatusBadge />
          </div>
        </header>

        {/* Acceso directo móvil/tablet a Bandeja de pendientes */}
        <section aria-label="Acceso a bandeja de pendientes" className="lg:hidden">
          <Link
            href="/pendientes"
            className={`min-h-12 rounded-lg border p-gutter-md flex items-center justify-between gap-gutter-md transition-colors duration-state-change ${
              hayPendientes
                ? 'border-pending-amber/40 bg-pending-amber-bg text-on-pending-amber-bg hover:opacity-95'
                : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
            }`}
          >
            <div className="flex items-center gap-gutter-md min-w-0">
              <span
                className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${
                  hayPendientes
                    ? 'bg-light-surface-container-low text-on-pending-amber-bg'
                    : 'bg-sync-green-bg text-on-sync-green-bg'
                }`}
              >
                <AulaIcon
                  name={hayPendientes ? 'inbox' : 'check_circle'}
                  className="w-5 h-5"
                />
              </span>
              <div className="min-w-0">
                <p className="font-headline text-title-md truncate">
                  {textoPendientesMovil}
                </p>
                <p className="font-body text-body-md opacity-85 truncate">
                  {hayPendientes
                    ? 'Toca para revisar y formalizar observaciones de aula'
                    : 'Consulta tus observaciones formalizadas'}
                </p>
              </div>
            </div>

            <span className="font-label text-label-lg shrink-0">
              Abrir
            </span>
          </Link>
        </section>

        {/* Cuadrícula 2x2 de materias activas */}
        <section aria-labelledby="grupos-heading" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2
              id="grupos-heading"
              className="font-headline text-title-md text-light-on-surface"
            >
              <span className="md:hidden">Tus grupos de hoy</span>
              <span className="hidden md:inline">Tus grupos</span>
            </h2>
            <span className="font-label text-label-sm text-light-on-surface-variant text-right">
              Toca para pasar lista
            </span>
          </div>

          {cargasActivas.length === 0 ? (
            <EstadoVacioOnboarding
              tieneGrupos={initialResumen.grupos.length > 0}
              tieneEstudiantes={totalEstudiantes > 0}
            />
          ) : (
            <div className="grid grid-cols-2 gap-gutter-md items-stretch">
              {cargasActivas.map((carga) => (
                <TarjetaCargaAcademica
                  key={carga.id}
                  carga={carga}
                  cantidadEstudiantes={
                    initialResumen.conteoEstudiantesPorGrupo[carga.grupo_id] ?? 0
                  }
                  resumenCalificaciones={
                    resumenCalificacionesPorAsignacion[carga.id]
                  }
                />
              ))}
            </div>
          )}
        </section>

        {/* Acceso limpio a Gestión */}
        {cargasActivas.length > 0 && (
          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md min-w-0">
              <span className="w-10 h-10 rounded-md bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <AulaIcon name="layers" className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h3 className="font-headline text-title-md text-light-on-surface">
                  Organización del aula
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                  {initialResumen.grupos.length} grupos · {totalEstudiantes}{' '}
                  estudiantes
                  {cargasArchivadasCount > 0
                    ? ` · ${cargasArchivadasCount} archivadas`
                    : ''}
                </p>
              </div>
            </div>

            <Link
              href="/gestion"
              className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-primary transition-colors duration-state-change hover:bg-light-surface-container"
            >
              <span>Gestionar grupos y listas</span>
            </Link>
          </section>
        )}
      </main>

      {!bandejaOculta ? (
        <aside
          aria-label="Bandeja de pendientes en escritorio"
          className="hidden lg:flex lg:flex-col w-[360px] xl:w-[400px] shrink-0 border-l border-light-outline-variant bg-light-surface-container-low p-gutter-xl"
        >
          <BandejaPendientesPanel
            observaciones={observacionesPendientes}
            totalPendientes={totalPendientes}
            onCerrar={ocultarBandeja}
          />
        </aside>
      ) : null}
    </div>
  );
}
