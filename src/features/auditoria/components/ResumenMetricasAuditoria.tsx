'use client';

import type {
  MetricasAuditoria,
  MetricasCalificacionesAuditoria,
} from '../services/csvExport';

type ResumenMetricasAuditoriaProps = {
  metricas: MetricasAuditoria;
  metricasCalificaciones?: MetricasCalificacionesAuditoria;
  calificacionesDisponibles?: boolean;
};

export function ResumenMetricasAuditoria({
  metricas,
  metricasCalificaciones,
  calificacionesDisponibles = true,
}: ResumenMetricasAuditoriaProps) {
  const totalNovedadesAsistencia =
    metricas.asistencias.ausente +
    metricas.asistencias.tardanza +
    metricas.asistencias.excusa;

  const porcentajeEjecucion = Math.max(
    0,
    Math.min(100, metricas.planeaciones.porcentajeEjecucion),
  );

  const calificacionesResumen: MetricasCalificacionesAuditoria =
    metricasCalificaciones ?? {
      total: 0,
      aprobadas: 0,
      enRiesgo: 0,
      promedioGeneral: null,
    };

  const promedioTexto =
    calificacionesResumen.promedioGeneral !== null
      ? calificacionesResumen.promedioGeneral.toFixed(1)
      : '—';

  return (
    <section
      aria-label="Resumen consolidado de auditoría"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg"
    >
      {/* Tarjeta Asistencias */}
      <article
        data-print-card="true"
        className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Asistencias
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Novedades registradas: {totalNovedadesAsistencia}
            </p>
          </div>
          <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
            {metricas.asistencias.total}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-gutter-xs">
          <div className="rounded-md bg-absent-red-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
            <dt className="font-label text-label-sm text-on-absent-red-bg">
              Ausente
            </dt>
            <dd className="font-mono text-mono-sm text-on-absent-red-bg tabular-nums">
              {metricas.asistencias.ausente}
            </dd>
          </div>
          <div className="rounded-md bg-pending-amber-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
            <dt className="font-label text-label-sm text-on-pending-amber-bg">
              Tardanza
            </dt>
            <dd className="font-mono text-mono-sm text-on-pending-amber-bg tabular-nums">
              {metricas.asistencias.tardanza}
            </dd>
          </div>
          <div className="rounded-md bg-light-secondary-container px-gutter-sm py-gutter-xs flex items-center justify-between">
            <dt className="font-label text-label-sm text-light-on-secondary-container">
              Excusa
            </dt>
            <dd className="font-mono text-mono-sm text-light-on-secondary-container tabular-nums">
              {metricas.asistencias.excusa}
            </dd>
          </div>
          <div className="rounded-md bg-sync-green-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
            <dt className="font-label text-label-sm text-on-sync-green-bg">
              Presente
            </dt>
            <dd className="font-mono text-mono-sm text-on-sync-green-bg tabular-nums">
              {metricas.asistencias.presente}
            </dd>
          </div>
        </dl>
      </article>

      {/* Tarjeta Observaciones */}
      <article
        data-print-card="true"
        className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Observaciones
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Activas: {metricas.observaciones.activas}
            </p>
          </div>
          <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
            {metricas.observaciones.total}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-gutter-xs">
          <div className="rounded-md bg-sync-green-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
            <dt className="font-label text-label-sm text-on-sync-green-bg">
              Formalizadas
            </dt>
            <dd className="font-mono text-mono-sm text-on-sync-green-bg tabular-nums">
              {metricas.observaciones.formalizadas}
            </dd>
          </div>
          <div className="rounded-md bg-pending-amber-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
            <dt className="font-label text-label-sm text-on-pending-amber-bg">
              Pendiente PC
            </dt>
            <dd className="font-mono text-mono-sm text-on-pending-amber-bg tabular-nums">
              {metricas.observaciones.pendientesRevisionPc}
            </dd>
          </div>
          <div className="rounded-md bg-light-surface-container px-gutter-sm py-gutter-xs flex items-center justify-between">
            <dt className="font-label text-label-sm text-light-on-surface-variant">
              Activas
            </dt>
            <dd className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              {metricas.observaciones.activas}
            </dd>
          </div>
          <div className="rounded-md bg-absent-red-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
            <dt className="font-label text-label-sm text-on-absent-red-bg">
              Anuladas
            </dt>
            <dd className="font-mono text-mono-sm text-on-absent-red-bg tabular-nums">
              {metricas.observaciones.anuladas}
            </dd>
          </div>
        </dl>
      </article>

      {/* Tarjeta Planeaciones */}
      <article
        data-print-card="true"
        className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Planeaciones
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Ejecución del periodo
            </p>
          </div>
          <span className="font-mono text-title-lg text-light-primary tabular-nums">
            {porcentajeEjecucion}%
          </span>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <div
            role="progressbar"
            aria-label="Porcentaje de planeaciones ejecutadas"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={porcentajeEjecucion}
            className="h-2.5 w-full rounded-full bg-light-surface-container overflow-hidden"
          >
            <div
              style={{ width: `${porcentajeEjecucion}%` }}
              className="h-full rounded-full bg-sync-green transition-[width] duration-state-change"
            />
          </div>

          <dl className="grid grid-cols-3 gap-gutter-xs">
            <div className="rounded-md bg-light-surface-container px-gutter-sm py-gutter-xs flex items-center justify-between">
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Total
              </dt>
              <dd className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                {metricas.planeaciones.total}
              </dd>
            </div>
            <div className="rounded-md bg-sync-green-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
              <dt className="font-label text-label-sm text-on-sync-green-bg">
                Ejecutadas
              </dt>
              <dd className="font-mono text-mono-sm text-on-sync-green-bg tabular-nums">
                {metricas.planeaciones.ejecutadas}
              </dd>
            </div>
            <div className="rounded-md bg-pending-amber-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
              <dt className="font-label text-label-sm text-on-pending-amber-bg">
                Pendientes
              </dt>
              <dd className="font-mono text-mono-sm text-on-pending-amber-bg tabular-nums">
                {metricas.planeaciones.pendientes}
              </dd>
            </div>
          </dl>
        </div>
      </article>

      {/* Tarjeta Calificaciones */}
      <article
        data-print-card="true"
        className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Calificaciones
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {calificacionesDisponibles
                ? `Promedio general: ${promedioTexto}`
                : 'Migración SQL pendiente'}
            </p>
          </div>
          <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
            {calificacionesResumen.total}
          </span>
        </div>

        {!calificacionesDisponibles ? (
          <p className="rounded-md bg-pending-amber-bg px-gutter-sm py-gutter-xs font-label text-label-sm text-on-pending-amber-bg">
            Ejecuta la migración de calificaciones para habilitar métricas.
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-gutter-xs">
            <div className="rounded-md bg-light-surface-container px-gutter-sm py-gutter-xs flex items-center justify-between">
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Total notas
              </dt>
              <dd className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                {calificacionesResumen.total}
              </dd>
            </div>
            <div className="rounded-md bg-light-secondary-container px-gutter-sm py-gutter-xs flex items-center justify-between">
              <dt className="font-label text-label-sm text-light-on-secondary-container">
                Promedio
              </dt>
              <dd className="font-mono text-mono-sm text-light-on-secondary-container tabular-nums">
                {promedioTexto}
              </dd>
            </div>
            <div className="rounded-md bg-sync-green-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
              <dt className="font-label text-label-sm text-on-sync-green-bg">
                Aprobadas
              </dt>
              <dd className="font-mono text-mono-sm text-on-sync-green-bg tabular-nums">
                {calificacionesResumen.aprobadas}
              </dd>
            </div>
            <div className="rounded-md bg-absent-red-bg px-gutter-sm py-gutter-xs flex items-center justify-between">
              <dt className="font-label text-label-sm text-on-absent-red-bg">
                En riesgo
              </dt>
              <dd className="font-mono text-mono-sm text-on-absent-red-bg tabular-nums">
                {calificacionesResumen.enRiesgo}
              </dd>
            </div>
          </dl>
        )}
      </article>
    </section>
  );
}
