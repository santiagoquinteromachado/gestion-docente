'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  esRecursoEnlaceObjeto,
  esRecursoStorageGuia,
} from '@/features/planeacion/schemas/planeacion.schema';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { SyncStatusBadge } from '@/shared/ui/SyncStatusBadge';
import {
  esFechaAulaValida,
  formatearFechaAulaLegible,
} from '@/shared/utils/fechaAula';
import {
  FiltroAuditoriaSchema,
  obtenerRangoAuditoriaPorDefecto,
  type FiltroAuditoriaInput,
  type TipoExportacionCsv,
} from '../schemas/auditoria.schema';
import {
  construirNombreArchivoCsv,
  generarCsvAsistencias,
  generarCsvCalificaciones,
  generarCsvConsolidado,
  generarCsvObservaciones,
  generarCsvPlaneaciones,
  type PlaneacionCsvItem,
} from '../services/csvExport';
import { ResumenMetricasAuditoria } from './ResumenMetricasAuditoria';
import type {
  AccionAuditoriaResultado,
  ReporteAuditoriaDTO,
} from './types';

type TabAuditoria =
  | 'ASISTENCIAS'
  | 'OBSERVACIONES'
  | 'PLANEACIONES'
  | 'CALIFICACIONES';

function formatearFechaCorta(fecha: string): string {
  if (!esFechaAulaValida(fecha)) {
    return fecha;
  }
  const texto = formatearFechaAulaLegible(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function formatearNumeroLista(numero: number | undefined): string {
  if (typeof numero !== 'number' || !Number.isFinite(numero)) {
    return '--';
  }
  return String(numero).padStart(2, '0');
}

function formatearTamanoArchivo(tamanoBytes: number): string {
  if (tamanoBytes < 1024) return `${tamanoBytes} B`;
  if (tamanoBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(tamanoBytes / 1024))} KB`;
  }
  return `${(tamanoBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function obtenerBadgeAsistencia(estado: string): {
  label: string;
  className: string;
} {
  switch (estado) {
    case 'AUSENTE':
      return {
        label: 'Ausente',
        className: 'bg-absent-red-bg text-on-absent-red-bg',
      };
    case 'TARDANZA':
      return {
        label: 'Tardanza',
        className: 'bg-pending-amber-bg text-on-pending-amber-bg',
      };
    case 'EXCUSA':
      return {
        label: 'Excusa',
        className: 'bg-light-secondary-container text-light-on-secondary-container',
      };
    case 'PRESENTE':
    default:
      return {
        label: 'Presente',
        className: 'bg-sync-green-bg text-on-sync-green-bg',
      };
  }
}

type AuditoriaViewProps = {
  initialReporte: ReporteAuditoriaDTO;
  consultarAuditoria: (
    input: unknown,
  ) => Promise<AccionAuditoriaResultado<ReporteAuditoriaDTO>>;
};

export function AuditoriaView({
  initialReporte,
  consultarAuditoria,
}: AuditoriaViewProps) {
  const [reporte, setReporte] = useState<ReporteAuditoriaDTO>(initialReporte);

  const [fechaInicio, setFechaInicio] = useState(
    initialReporte.filtros.fechaInicio,
  );
  const [fechaFin, setFechaFin] = useState(initialReporte.filtros.fechaFin);
  const [grupoId, setGrupoId] = useState(initialReporte.filtros.grupoId ?? '');
  const [asignacionId, setAsignacionId] = useState(
    initialReporte.filtros.asignacionId ?? '',
  );
  const [estudianteId, setEstudianteId] = useState(
    initialReporte.filtros.estudianteId ?? '',
  );
  const [busqueda, setBusqueda] = useState(initialReporte.filtros.busqueda);
  const [incluirAnuladas, setIncluirAnuladas] = useState(
    initialReporte.filtros.incluirAnuladas,
  );

  const [tabActiva, setTabActiva] = useState<TabAuditoria>('ASISTENCIAS');
  const [tipoCsv, setTipoCsv] = useState<TipoExportacionCsv>('CONSOLIDADO');
  const [consultando, setConsultando] = useState(false);
  const [errorFiltro, setErrorFiltro] = useState<string | null>(null);
  const [avisoExport, setAvisoExport] = useState<string | null>(null);

  const cargasFiltradasPorGrupo = useMemo(() => {
    if (!grupoId) {
      return reporte.catalogos.cargas;
    }
    return reporte.catalogos.cargas.filter((c) => c.grupo_id === grupoId);
  }, [reporte.catalogos.cargas, grupoId]);

  const estudiantesFiltradosPorGrupo = useMemo(() => {
    if (!grupoId) {
      return reporte.catalogos.estudiantes;
    }
    return reporte.catalogos.estudiantes.filter((e) => e.grupo_id === grupoId);
  }, [reporte.catalogos.estudiantes, grupoId]);

  function handleCambioGrupo(nuevoGrupoId: string) {
    setGrupoId(nuevoGrupoId);
    setErrorFiltro(null);

    if (!nuevoGrupoId) {
      return;
    }

    if (
      asignacionId &&
      !reporte.catalogos.cargas.some(
        (c) => c.id === asignacionId && c.grupo_id === nuevoGrupoId,
      )
    ) {
      setAsignacionId('');
    }

    if (
      estudianteId &&
      !reporte.catalogos.estudiantes.some(
        (e) => e.id === estudianteId && e.grupo_id === nuevoGrupoId,
      )
    ) {
      setEstudianteId('');
    }
  }

  async function ejecutarConsulta(filtros: FiltroAuditoriaInput) {
    const parsed = FiltroAuditoriaSchema.safeParse(filtros);
    if (!parsed.success) {
      setErrorFiltro(
        parsed.error.issues[0]?.message ??
          'Revisa los filtros de fecha y selección.',
      );
      return;
    }

    setErrorFiltro(null);
    setAvisoExport(null);
    setConsultando(true);
    try {
      const resultado = await consultarAuditoria(parsed.data);
      if (!resultado.ok) {
        setErrorFiltro(resultado.error);
        return;
      }

      setReporte(resultado.data);
    } catch {
      setErrorFiltro(
        'No fue posible consultar el reporte de auditoría. Verifica tu conexión.',
      );
    } finally {
      setConsultando(false);
    }
  }

  async function handleAplicarFiltros(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await ejecutarConsulta({
      fechaInicio,
      fechaFin,
      grupoId: grupoId || undefined,
      asignacionId: asignacionId || undefined,
      estudianteId: estudianteId || undefined,
      busqueda: busqueda.trim(),
      incluirAnuladas,
    });
  }

  async function handleRestablecer() {
    const rangoDefecto = obtenerRangoAuditoriaPorDefecto();
    setFechaInicio(rangoDefecto.fechaInicio);
    setFechaFin(rangoDefecto.fechaFin);
    setGrupoId('');
    setAsignacionId('');
    setEstudianteId('');
    setBusqueda('');
    setIncluirAnuladas(true);

    await ejecutarConsulta({
      fechaInicio: rangoDefecto.fechaInicio,
      fechaFin: rangoDefecto.fechaFin,
      busqueda: '',
      incluirAnuladas: true,
    });
  }

  function handleDescargarCsv() {
    setAvisoExport(null);

    if (typeof window === 'undefined') {
      return;
    }

    const planeacionesParaCsv: PlaneacionCsvItem[] = reporte.planeaciones.map(
      (plan) => ({
        ...plan,
        recursos_urls:
          plan.recursos_urls as unknown as PlaneacionCsvItem['recursos_urls'],
      }),
    );

    let contenidoCsv = '';
    switch (tipoCsv) {
      case 'ASISTENCIAS':
        contenidoCsv = generarCsvAsistencias(reporte.asistencias);
        break;
      case 'OBSERVACIONES':
        contenidoCsv = generarCsvObservaciones(reporte.observaciones);
        break;
      case 'PLANEACIONES':
        contenidoCsv = generarCsvPlaneaciones(planeacionesParaCsv);
        break;
      case 'CALIFICACIONES':
        contenidoCsv = generarCsvCalificaciones(reporte.calificaciones);
        break;
      case 'CONSOLIDADO':
      default:
        contenidoCsv = generarCsvConsolidado({
          filtros: reporte.filtros,
          metricas: reporte.metricas,
          asistencias: reporte.asistencias,
          observaciones: reporte.observaciones,
          planeaciones: planeacionesParaCsv,
          calificaciones: reporte.calificaciones,
          metricasCalificaciones: reporte.metricasCalificaciones,
        });
        break;
    }

    const nombreArchivo = construirNombreArchivoCsv(
      tipoCsv,
      reporte.filtros.fechaInicio,
      reporte.filtros.fechaFin,
    );

    const blob = new Blob([contenidoCsv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', nombreArchivo);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setAvisoExport(`Archivo "${nombreArchivo}" descargado.`);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function handleImprimir() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  return (
    <main className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 md:pb-section flex flex-col gap-gutter-xl max-w-[480px] md:max-w-6xl mx-auto w-full">
      {/* Cabecera */}
      <header className="flex flex-col lg:flex-row lg:items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-display-md-mobile md:text-display-md text-light-on-surface">
              Auditoría y reportes
            </h1>
            <span data-print-hide="true">
              <SyncStatusBadge />
            </span>
          </div>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Periodo consultado:{' '}
            <span className="font-label text-light-on-surface">
              {formatearFechaCorta(reporte.filtros.fechaInicio)}
            </span>{' '}
            al{' '}
            <span className="font-label text-light-on-surface">
              {formatearFechaCorta(reporte.filtros.fechaFin)}
            </span>
          </p>
        </div>

        <div
          data-print-hide="true"
          className="flex flex-wrap items-center gap-gutter-sm shrink-0 print:hidden"
        >
          <div className="flex items-center gap-gutter-xs">
            <label htmlFor="tipo-csv" className="sr-only">
              Tipo de archivo CSV
            </label>
            <select
              id="tipo-csv"
              value={tipoCsv}
              onChange={(event) =>
                setTipoCsv(event.target.value as TipoExportacionCsv)
              }
              className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-lg text-light-on-surface"
            >
              <option value="CONSOLIDADO">CSV Consolidado</option>
              <option value="ASISTENCIAS">CSV Asistencias</option>
              <option value="OBSERVACIONES">CSV Observaciones</option>
              <option value="PLANEACIONES">CSV Planeaciones</option>
              <option value="CALIFICACIONES">CSV Calificaciones</option>
            </select>

            <button
              type="button"
              onClick={handleDescargarCsv}
              className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary shadow-sm transition-opacity duration-state-change hover:opacity-95"
            >
              <AulaIcon name="download" className="w-5 h-5 shrink-0" />
              <span>Descargar CSV</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleImprimir}
            className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container"
          >
            <AulaIcon name="printer" className="w-5 h-5 shrink-0" />
            <span>Imprimir</span>
          </button>
        </div>
      </header>

      {/* Barra de filtros combinados */}
      <section
        aria-label="Filtros del reporte de auditoría"
        data-print-hide="true"
        className="print:hidden rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg shadow-sm"
      >
        <form
          onSubmit={(event) => void handleAplicarFiltros(event)}
          className="flex flex-col gap-gutter-md"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="filtro-fecha-inicio"
                className="font-label text-label-sm text-light-on-surface-variant"
              >
                Desde
              </label>
              <input
                id="filtro-fecha-inicio"
                type="date"
                value={fechaInicio}
                onChange={(event) => {
                  setFechaInicio(event.target.value);
                  setErrorFiltro(null);
                }}
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="filtro-fecha-fin"
                className="font-label text-label-sm text-light-on-surface-variant"
              >
                Hasta
              </label>
              <input
                id="filtro-fecha-fin"
                type="date"
                value={fechaFin}
                onChange={(event) => {
                  setFechaFin(event.target.value);
                  setErrorFiltro(null);
                }}
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="filtro-grupo"
                className="font-label text-label-sm text-light-on-surface-variant"
              >
                Grupo
              </label>
              <select
                id="filtro-grupo"
                value={grupoId}
                onChange={(event) => handleCambioGrupo(event.target.value)}
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface"
              >
                <option value="">Todos los grupos</option>
                {reporte.catalogos.grupos.map((grupo) => (
                  <option key={grupo.id} value={grupo.id}>
                    {grupo.nombre} ({grupo.anio_lectivo})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="filtro-asignacion"
                className="font-label text-label-sm text-light-on-surface-variant"
              >
                Materia / Asignación
              </label>
              <select
                id="filtro-asignacion"
                value={asignacionId}
                onChange={(event) => {
                  setAsignacionId(event.target.value);
                  setErrorFiltro(null);
                }}
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface"
              >
                <option value="">Todas las materias</option>
                {cargasFiltradasPorGrupo.map((carga) => (
                  <option key={carga.id} value={carga.id}>
                    {carga.materia}
                    {carga.grupo ? ` · ${carga.grupo.nombre}` : ''}
                    {!carga.activa ? ' (Archivada)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="filtro-estudiante"
                className="font-label text-label-sm text-light-on-surface-variant"
              >
                Estudiante
              </label>
              <select
                id="filtro-estudiante"
                value={estudianteId}
                onChange={(event) => {
                  setEstudianteId(event.target.value);
                  setErrorFiltro(null);
                }}
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface"
              >
                <option value="">Todos los estudiantes</option>
                {estudiantesFiltradosPorGrupo.map((est) => (
                  <option key={est.id} value={est.id}>
                    #{formatearNumeroLista(est.numero_lista)} ·{' '}
                    {est.nombre_completo}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
            <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-md flex-1">
              <div className="relative flex-1 max-w-md">
                <AulaIcon
                  name="search"
                  className="w-5 h-5 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="search"
                  aria-label="Buscar en auditoría"
                  value={busqueda}
                  onChange={(event) => setBusqueda(event.target.value)}
                  placeholder="Buscar estudiante, nota, tema o motivo..."
                  className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface pl-10 pr-gutter-md font-body text-body-md text-light-on-surface"
                />
              </div>

              <label className="min-h-12 inline-flex items-center gap-gutter-sm px-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={incluirAnuladas}
                  onChange={(event) =>
                    setIncluirAnuladas(event.target.checked)
                  }
                  className="w-5 h-5 accent-light-primary rounded-sm"
                />
                <span className="font-label text-label-lg text-light-on-surface">
                  Incluir observaciones anuladas
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
              <button
                type="button"
                disabled={consultando}
                onClick={() => void handleRestablecer()}
                className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
              >
                Restablecer
              </button>
              <button
                type="submit"
                disabled={consultando}
                className="min-h-12 rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
              >
                {consultando ? 'Consultando...' : 'Aplicar filtros'}
              </button>
            </div>
          </div>

          {errorFiltro ? (
            <p
              role="alert"
              className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-sm font-label text-label-lg text-on-absent-red-bg"
            >
              {errorFiltro}
            </p>
          ) : null}
        </form>
      </section>

      {avisoExport ? (
        <div
          role="status"
          aria-live="polite"
          data-print-hide="true"
          className="print:hidden rounded-lg border border-sync-green/30 bg-sync-green-bg px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md text-on-sync-green-bg"
        >
          <span className="font-label text-label-lg">{avisoExport}</span>
          <button
            type="button"
            onClick={() => setAvisoExport(null)}
            aria-label="Cerrar aviso de exportación"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md hover:bg-light-surface-container-low/60"
          >
            <AulaIcon name="close" className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* Métricas consolidadas */}
      <ResumenMetricasAuditoria
        metricas={reporte.metricas}
        metricasCalificaciones={reporte.metricasCalificaciones}
        calificacionesDisponibles={reporte.calificacionesDisponibles}
      />

      {/* Pestañas en pantalla */}
      <div
        role="tablist"
        aria-label="Detalle del reporte por módulo"
        data-print-hide="true"
        className="print:hidden flex flex-wrap items-center gap-gutter-xs"
      >
        {(
          [
            {
              key: 'ASISTENCIAS' as const,
              label: `Asistencias (${reporte.asistencias.length})`,
            },
            {
              key: 'OBSERVACIONES' as const,
              label: `Observaciones (${reporte.observaciones.length})`,
            },
            {
              key: 'PLANEACIONES' as const,
              label: `Planeaciones (${reporte.planeaciones.length})`,
            },
            {
              key: 'CALIFICACIONES' as const,
              label: `Calificaciones (${reporte.calificaciones.length})`,
            },
          ] satisfies ReadonlyArray<{ key: TabAuditoria; label: string }>
        ).map((tab) => {
          const activa = tabActiva === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activa}
              onClick={() => setTabActiva(tab.key)}
              className={`min-h-12 rounded-full px-gutter-lg font-label text-label-lg tabular-nums transition-colors duration-state-change ${
                activa
                  ? 'bg-light-primary text-light-on-primary'
                  : 'border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Sección Asistencias */}
      <section
        aria-label="Detalle de asistencias"
        className={
          tabActiva === 'ASISTENCIAS'
            ? 'flex flex-col gap-gutter-md'
            : 'hidden print:flex flex-col gap-gutter-md'
        }
      >
        <h2 className="font-headline text-title-lg text-light-on-surface">
          Registro de asistencias ({reporte.asistencias.length})
        </h2>

        {reporte.asistencias.length === 0 ? (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No hay registros de asistencia para los filtros seleccionados.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container">
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Fecha
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Grupo / Materia
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    N°
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Estudiante
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Estado
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Observación / Excusa
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {reporte.asistencias.map((item) => {
                  const badge = obtenerBadgeAsistencia(item.estado);
                  return (
                    <tr key={item.id}>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface whitespace-nowrap tabular-nums">
                        {item.fecha}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface">
                        <span className="font-label text-label-lg">
                          {item.carga?.materia ?? 'Materia'}
                        </span>
                        {item.carga?.grupo ? (
                          <span className="text-light-on-surface-variant">
                            {' '}
                            · {item.carga.grupo.nombre}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {formatearNumeroLista(item.estudiante?.numero_lista)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface">
                        {item.estudiante?.nombre_completo ?? 'Estudiante'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface-variant">
                        {item.observacion_excusa || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sección Observaciones */}
      <section
        aria-label="Detalle de observaciones"
        className={
          tabActiva === 'OBSERVACIONES'
            ? 'flex flex-col gap-gutter-md'
            : 'hidden print:flex flex-col gap-gutter-md'
        }
      >
        <h2 className="font-headline text-title-lg text-light-on-surface">
          Observaciones pedagógicas y de convivencia (
          {reporte.observaciones.length})
        </h2>

        {reporte.observaciones.length === 0 ? (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No hay observaciones registradas para los filtros seleccionados.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {reporte.observaciones.map((obs) => {
              const badgeEstado = obs.anulada
                ? {
                    label: 'Anulada',
                    className: 'bg-absent-red-bg text-on-absent-red-bg',
                  }
                : obs.revisada_en_pc
                  ? {
                      label: 'Formalizada',
                      className: 'bg-sync-green-bg text-on-sync-green-bg',
                    }
                  : {
                      label: 'Pendiente PC',
                      className: 'bg-pending-amber-bg text-on-pending-amber-bg',
                    };

              return (
                <article
                  key={obs.id}
                  data-print-card="true"
                  className={`rounded-xl border bg-light-surface-container-low p-gutter-lg shadow-sm flex flex-col gap-gutter-sm ${
                    obs.anulada
                      ? 'border-absent-red/35'
                      : 'border-light-outline-variant'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <span className="font-mono text-mono-sm rounded-sm bg-light-surface-container px-gutter-sm py-0.5 text-light-on-surface tabular-nums">
                        #{formatearNumeroLista(obs.estudiante?.numero_lista)}
                      </span>
                      <h3 className="font-headline text-title-md text-light-on-surface">
                        {obs.estudiante?.nombre_completo ?? 'Estudiante'}
                      </h3>
                      <span className="font-body text-body-md text-light-on-surface-variant">
                        · {obs.carga?.materia ?? 'Materia'}
                        {obs.carga?.grupo ? ` (${obs.carga.grupo.nombre})` : ''}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <span className="rounded-full bg-light-surface-container px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                        {obs.categoria}
                      </span>
                      <span
                        className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${badgeEstado.className}`}
                      >
                        {badgeEstado.label}
                      </span>
                      <time className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {obs.fecha}
                      </time>
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <p className="font-body text-body-md text-light-on-surface">
                      <span className="font-label text-label-lg">
                        Nota rápida:{' '}
                      </span>
                      {obs.nota_rapida}
                    </p>

                    {obs.detalle_formal ? (
                      <p className="font-body text-body-md text-light-on-surface-variant whitespace-pre-wrap">
                        <span className="font-label text-label-lg text-light-on-surface">
                          Detalle formal:{' '}
                        </span>
                        {obs.detalle_formal}
                      </p>
                    ) : null}

                    {obs.anulada ? (
                      <div className="mt-gutter-xs rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-sm flex flex-wrap items-center gap-gutter-xs">
                        <span className="rounded-full bg-light-surface-container-low px-gutter-sm py-0.5 font-label text-label-sm text-on-absent-red-bg">
                          Motivo de anulación
                        </span>
                        <p className="font-body text-body-md text-on-absent-red-bg">
                          {obs.motivo_anulacion || 'Sin motivo registrado.'}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Sección Planeaciones */}
      <section
        aria-label="Detalle de planeaciones"
        className={
          tabActiva === 'PLANEACIONES'
            ? 'flex flex-col gap-gutter-md'
            : 'hidden print:flex flex-col gap-gutter-md'
        }
      >
        <h2 className="font-headline text-title-lg text-light-on-surface">
          Planeaciones de clase ({reporte.planeaciones.length})
        </h2>

        {reporte.planeaciones.length === 0 ? (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No hay planeaciones registradas para los filtros seleccionados.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {reporte.planeaciones.map((plan) => (
              <article
                key={plan.id}
                data-print-card="true"
                className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg shadow-sm flex flex-col gap-gutter-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                  <span className="font-label text-label-sm rounded-full bg-light-secondary-container px-gutter-md py-gutter-xs text-light-on-secondary-container">
                    {plan.carga?.materia ?? 'Materia'}
                    {plan.carga?.grupo ? ` · ${plan.carga.grupo.nombre}` : ''}
                  </span>

                  <div className="flex items-center gap-gutter-xs">
                    <span
                      className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${
                        plan.ejecutada
                          ? 'bg-sync-green-bg text-on-sync-green-bg'
                          : 'bg-pending-amber-bg text-on-pending-amber-bg'
                      }`}
                    >
                      {plan.ejecutada ? 'Ejecutada' : 'Pendiente'}
                    </span>
                    <time className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {plan.fecha_clase}
                    </time>
                  </div>
                </div>

                <h3 className="font-headline text-title-md text-light-on-surface">
                  {plan.tema}
                </h3>

                {plan.objetivo_pedagogico ? (
                  <p className="font-body text-body-md text-light-on-surface-variant whitespace-pre-wrap">
                    {plan.objetivo_pedagogico}
                  </p>
                ) : null}

                {plan.recursos.length > 0 ? (
                  <div className="pt-gutter-xs border-t border-light-outline-variant flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Recursos y guías ({plan.recursos.length})
                    </span>
                    <ul className="flex flex-wrap gap-gutter-xs">
                      {plan.recursos.map((rec, index) => {
                        if (esRecursoStorageGuia(rec)) {
                          return (
                            <li
                              key={`${rec.path}-${index}`}
                              className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant bg-light-surface px-gutter-sm py-1 font-label text-label-sm text-light-on-surface"
                            >
                              <AulaIcon
                                name="file_text"
                                className="w-4 h-4 shrink-0 text-light-primary"
                              />
                              <span className="max-w-[180px] truncate">
                                {rec.nombre}
                              </span>
                              <span className="rounded-sm bg-light-primary-container px-1.5 py-0.5 text-[11px] text-light-on-primary-container">
                                Archivo privado ·{' '}
                                {formatearTamanoArchivo(rec.tamanoBytes)}
                              </span>
                            </li>
                          );
                        }

                        const url = esRecursoEnlaceObjeto(rec) ? rec.url : rec;
                        const titulo = esRecursoEnlaceObjeto(rec)
                          ? rec.titulo
                          : rec;

                        return (
                          <li key={`${url}-${index}`}>
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-light-outline-variant bg-light-surface px-gutter-sm py-1 font-label text-label-sm text-light-primary hover:bg-light-surface-container"
                            >
                              <AulaIcon
                                name="link"
                                className="w-3.5 h-3.5 shrink-0"
                              />
                              <span className="max-w-[180px] truncate">
                                {titulo}
                              </span>
                              <AulaIcon
                                name="external_link"
                                className="w-3 h-3 shrink-0 opacity-75"
                              />
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Sección Calificaciones */}
      <section
        aria-label="Detalle de calificaciones"
        className={
          tabActiva === 'CALIFICACIONES'
            ? 'flex flex-col gap-gutter-md'
            : 'hidden print:flex flex-col gap-gutter-md'
        }
      >
        <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Registro de calificaciones ({reporte.calificaciones.length})
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
            Nota aprobatoria: {reporte.notaAprobatoria.toFixed(1)}
          </span>
        </div>

        {!reporte.calificacionesDisponibles ? (
          <div
            role="alert"
            className="rounded-xl border border-pending-amber/40 bg-pending-amber-bg p-gutter-xl text-on-pending-amber-bg flex flex-col gap-gutter-xs"
          >
            <p className="font-headline text-title-md">
              Módulo de calificaciones pendiente de migración SQL
            </p>
            <p className="font-body text-body-md">
              Ejecuta el script{' '}
              <code className="font-mono text-mono-sm font-semibold">
                supabase/calificaciones_migration.sql
              </code>{' '}
              en Supabase Cloud para consultar y auditar las calificaciones.
            </p>
          </div>
        ) : reporte.calificaciones.length === 0 ? (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No hay calificaciones registradas para los filtros seleccionados.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container">
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Fecha actividad
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Periodo
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Grupo / Materia
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Actividad / %
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    N°
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Estudiante
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant text-right">
                    Nota
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {reporte.calificaciones.map((item) => {
                  const aprobado = item.estado_desempeno === 'Aprobado';
                  return (
                    <tr key={item.id}>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface whitespace-nowrap tabular-nums">
                        {item.actividad?.fecha ?? '—'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap tabular-nums">
                        {item.actividad ? `P${item.actividad.periodo}` : '—'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface">
                        <span className="font-label text-label-lg">
                          {item.carga?.materia ?? 'Materia'}
                        </span>
                        {item.carga?.grupo ? (
                          <span className="text-light-on-surface-variant">
                            {' '}
                            · {item.carga.grupo.nombre}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface">
                        <span>{item.actividad?.nombre ?? 'Actividad'}</span>
                        {item.actividad ? (
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {' '}
                            ({item.actividad.porcentaje}%)
                          </span>
                        ) : null}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {formatearNumeroLista(item.estudiante?.numero_lista)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface">
                        {item.estudiante?.nombre_completo ?? 'Estudiante'}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-mono text-body-md font-semibold text-light-on-surface tabular-nums whitespace-nowrap">
                        {Number(item.nota).toFixed(1)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${
                            aprobado
                              ? 'bg-sync-green-bg text-on-sync-green-bg'
                              : 'bg-absent-red-bg text-on-absent-red-bg'
                          }`}
                        >
                          {aprobado ? 'Aprobado' : 'En riesgo'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
