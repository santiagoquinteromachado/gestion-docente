'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PlanillaCalificacionesView } from '@/features/calificaciones/components/PlanillaCalificacionesView';
import type {
  CalificacionesAcciones,
  PlanillaPeriodoDTO,
} from '@/features/calificaciones/components/types';
import { ListaObservacionesDia } from '@/features/observador/components/ListaObservacionesDia';
import { ObservacionRapidaSheet } from '@/features/observador/components/ObservacionRapidaSheet';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { useSidebarCollapsed } from '@/shared/ui/DashboardShell';
import { SyncStatusBadge } from '@/shared/ui/SyncStatusBadge';
import { esFechaAulaValida } from '@/shared/utils/fechaAula';
import { FilaEstudianteAsistencia } from './FilaEstudianteAsistencia';
import type {
  CargaSalonInfo,
  EstadoAsistenciaUI,
  EstudianteSalonItem,
  MateriaActivaChip,
  ObservacionSalonItem,
  RegistroPaseListaPayload,
  ResumenConteosSalon,
  SalonAcciones,
  TabSalon,
} from './types';

type SnapshotEstado = {
  estado: EstadoAsistenciaUI;
  observacion_excusa: string | null;
};

type BannerFeedback = {
  tipo: 'exito' | 'offline' | 'error';
  texto: string;
};

function normalizarExcusa(valor: string | null | undefined): string | null {
  if (valor === null || valor === undefined) {
    return null;
  }
  const limpio = valor.trim();
  return limpio.length > 0 ? limpio : null;
}

function normalizarTextoBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function construirMapaSnapshot(
  estudiantes: ReadonlyArray<EstudianteSalonItem>,
): Record<string, SnapshotEstado> {
  const mapa: Record<string, SnapshotEstado> = {};
  for (const est of estudiantes) {
    mapa[est.estudiante_id] = {
      estado: est.estado,
      observacion_excusa:
        est.estado === 'EXCUSA'
          ? normalizarExcusa(est.observacion_excusa)
          : null,
    };
  }
  return mapa;
}

function calcularResumen(
  estudiantes: ReadonlyArray<EstudianteSalonItem>,
): ResumenConteosSalon {
  let presentes = 0;
  let ausentes = 0;
  let tardanzas = 0;
  let excusas = 0;

  for (const est of estudiantes) {
    switch (est.estado) {
      case 'PRESENTE':
        presentes += 1;
        break;
      case 'AUSENTE':
        ausentes += 1;
        break;
      case 'TARDANZA':
        tardanzas += 1;
        break;
      case 'EXCUSA':
        excusas += 1;
        break;
    }
  }

  return {
    total: estudiantes.length,
    presentes,
    ausentes,
    tardanzas,
    excusas,
  };
}

type VistaSalonClaseProps = {
  carga: CargaSalonInfo;
  fecha: string;
  materiasActivas: MateriaActivaChip[];
  initialEstudiantes: EstudianteSalonItem[];
  initialObservaciones: ObservacionSalonItem[];
  acciones: SalonAcciones;
  initialTab?: TabSalon;
  calificacionesDisponibles?: boolean;
  initialPlanilla?: PlanillaPeriodoDTO;
  calificacionesAcciones?: CalificacionesAcciones;
};

export function VistaSalonClase({
  carga,
  fecha,
  materiasActivas,
  initialEstudiantes,
  initialObservaciones,
  acciones,
  initialTab = 'asistencia',
  calificacionesDisponibles = true,
  initialPlanilla,
  calificacionesAcciones,
}: VistaSalonClaseProps) {
  const router = useRouter();
  const sidebarCollapsed = useSidebarCollapsed();

  const [tabActiva, setTabActiva] = useState<TabSalon>(initialTab);
  const [estudiantes, setEstudiantes] =
    useState<EstudianteSalonItem[]>(initialEstudiantes);
  const [savedSnapshot, setSavedSnapshot] = useState<
    Record<string, SnapshotEstado>
  >(() => construirMapaSnapshot(initialEstudiantes));
  const [observaciones, setObservaciones] =
    useState<ObservacionSalonItem[]>(initialObservaciones);
  const [fechaInput, setFechaInput] = useState<string>(fecha);
  const [filterText, setFilterText] = useState<string>('');

  const [guardandoLote, setGuardandoLote] = useState(false);
  const [guardandoFilaId, setGuardandoFilaId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<BannerFeedback | null>(null);
  const [estudianteObservacion, setEstudianteObservacion] =
    useState<EstudianteSalonItem | null>(null);

  const ultimaSolicitudEstadoRef = useRef<Record<string, EstadoAsistenciaUI>>(
    {},
  );

  const [prevFecha, setPrevFecha] = useState(fecha);
  const [prevTabProp, setPrevTabProp] = useState(initialTab);
  const [prevEstudiantesProp, setPrevEstudiantesProp] =
    useState(initialEstudiantes);
  const [prevObservacionesProp, setPrevObservacionesProp] =
    useState(initialObservaciones);

  if (initialTab !== prevTabProp) {
    setPrevTabProp(initialTab);
    setTabActiva(initialTab);
  }

  if (fecha !== prevFecha || initialEstudiantes !== prevEstudiantesProp) {
    setPrevFecha(fecha);
    setPrevEstudiantesProp(initialEstudiantes);
    setFechaInput(fecha);
    setEstudiantes(initialEstudiantes);
    setSavedSnapshot(construirMapaSnapshot(initialEstudiantes));
  }

  if (initialObservaciones !== prevObservacionesProp) {
    setPrevObservacionesProp(initialObservaciones);
    setObservaciones(initialObservaciones);
  }

  const resumen = useMemo(() => calcularResumen(estudiantes), [estudiantes]);

  const estudiantesFiltrados = useMemo(() => {
    const q = normalizarTextoBusqueda(filterText);
    if (!q) return estudiantes;
    return estudiantes.filter((est) => {
      const numeroPad = String(est.numero_lista).padStart(2, '0');
      const numeroSimple = String(est.numero_lista);
      return (
        normalizarTextoBusqueda(est.nombre_completo).includes(q) ||
        numeroPad.includes(q) ||
        numeroSimple === q
      );
    });
  }, [estudiantes, filterText]);

  const cambiosPendientes = useMemo<RegistroPaseListaPayload[]>(() => {
    const lista: RegistroPaseListaPayload[] = [];
    for (const est of estudiantes) {
      const guardado = savedSnapshot[est.estudiante_id];
      const excusaActual =
        est.estado === 'EXCUSA'
          ? normalizarExcusa(est.observacion_excusa)
          : null;
      const excusaGuardada = guardado?.observacion_excusa ?? null;

      if (
        !guardado ||
        guardado.estado !== est.estado ||
        excusaGuardada !== excusaActual
      ) {
        lista.push({
          estudiante_id: est.estudiante_id,
          estado: est.estado,
          observacion_excusa: excusaActual,
        });
      }
    }
    return lista;
  }, [estudiantes, savedSnapshot]);

  const pendientesIds = useMemo(
    () => new Set(cambiosPendientes.map((item) => item.estudiante_id)),
    [cambiosPendientes],
  );

  function handleCambioFecha(nuevaFecha: string) {
    setFechaInput(nuevaFecha);
    if (esFechaAulaValida(nuevaFecha) && nuevaFecha !== fecha) {
      setFeedback(null);
      router.push(`/clase/${carga.id}?fecha=${nuevaFecha}`);
    }
  }

  async function handleCambiarEstado(
    estudianteId: string,
    nuevoEstado: EstadoAsistenciaUI,
  ) {
    setFeedback(null);

    const actual = estudiantes.find(
      (est) => est.estudiante_id === estudianteId,
    );
    const excusaParaEnviar =
      nuevoEstado === 'EXCUSA'
        ? normalizarExcusa(actual?.observacion_excusa)
        : null;

    ultimaSolicitudEstadoRef.current[estudianteId] = nuevoEstado;

    setEstudiantes((prev) =>
      prev.map((est) => {
        if (est.estudiante_id !== estudianteId) {
          return est;
        }
        return {
          ...est,
          estado: nuevoEstado,
          observacion_excusa:
            nuevoEstado === 'EXCUSA' ? est.observacion_excusa : null,
          tieneNovedad: nuevoEstado !== 'PRESENTE',
        };
      }),
    );

    const resultado = await acciones.registrarAsistenciaEstudiante({
      asignacion_id: carga.id,
      estudiante_id: estudianteId,
      fecha,
      estado: nuevoEstado,
      observacion_excusa: excusaParaEnviar,
    });

    if (ultimaSolicitudEstadoRef.current[estudianteId] !== nuevoEstado) {
      return;
    }

    if (!resultado.ok) {
      setFeedback({ tipo: 'error', texto: resultado.error });
      return;
    }

    setSavedSnapshot((prev) => ({
      ...prev,
      [estudianteId]: {
        estado: nuevoEstado,
        observacion_excusa: excusaParaEnviar,
      },
    }));
  }

  function handleCambiarExcusa(estudianteId: string, observacion: string) {
    setFeedback(null);
    setEstudiantes((prev) =>
      prev.map((est) =>
        est.estudiante_id === estudianteId
          ? { ...est, observacion_excusa: observacion }
          : est,
      ),
    );
  }

  async function handleGuardarExcusa(estudianteId: string) {
    const objetivo = estudiantes.find(
      (est) => est.estudiante_id === estudianteId,
    );
    if (!objetivo) {
      return;
    }

    const excusaLimpia = normalizarExcusa(objetivo.observacion_excusa);
    setGuardandoFilaId(estudianteId);
    setFeedback(null);

    try {
      const resultado = await acciones.registrarAsistenciaEstudiante({
        asignacion_id: carga.id,
        estudiante_id: estudianteId,
        fecha,
        estado: objetivo.estado,
        observacion_excusa: objetivo.estado === 'EXCUSA' ? excusaLimpia : null,
      });

      if (!resultado.ok) {
        setFeedback({ tipo: 'error', texto: resultado.error });
        return;
      }

      setSavedSnapshot((prev) => ({
        ...prev,
        [estudianteId]: {
          estado: objetivo.estado,
          observacion_excusa:
            objetivo.estado === 'EXCUSA' ? excusaLimpia : null,
        },
      }));

      setFeedback({
        tipo: resultado.modoOffline ? 'offline' : 'exito',
        texto: resultado.modoOffline
          ? `Excusa de ${objetivo.nombre_completo} guardada en el celular.`
          : `Excusa de ${objetivo.nombre_completo} guardada.`,
      });
    } finally {
      setGuardandoFilaId(null);
    }
  }

  async function handleGuardarPaseLista() {
    setFeedback(null);

    if (
      cambiosPendientes.length === 0 &&
      typeof navigator !== 'undefined' &&
      navigator.onLine === false
    ) {
      setFeedback({
        tipo: 'exito',
        texto: 'Asistencia del día al día (sin cambios pendientes).',
      });
      return;
    }

    setGuardandoLote(true);
    try {
      const resultado = await acciones.guardarPaseLista({
        asignacion_id: carga.id,
        fecha,
        registros: cambiosPendientes,
      });

      if (!resultado.ok) {
        setFeedback({ tipo: 'error', texto: resultado.error });
        return;
      }

      setSavedSnapshot(construirMapaSnapshot(estudiantes));
      setFeedback({
        tipo: resultado.modoOffline ? 'offline' : 'exito',
        texto: resultado.modoOffline
          ? 'Guardado en celular. Se sincronizará automáticamente cuando vuelva internet.'
          : cambiosPendientes.length > 0
            ? 'Pase de lista guardado correctamente.'
            : 'Asistencia del día confirmada.',
      });
    } finally {
      setGuardandoLote(false);
    }
  }

  function handleObservacionCreada(
    nuevaObs: ObservacionSalonItem,
    modoOffline?: boolean,
  ) {
    setObservaciones((prev) => [nuevaObs, ...prev]);
    setFeedback({
      tipo: modoOffline ? 'offline' : 'exito',
      texto: modoOffline
        ? 'Observación guardada en el celular.'
        : 'Observación guardada correctamente.',
    });
  }

  function handleObservacionAnulada(id: string, modoOffline?: boolean) {
    setObservaciones((prev) =>
      prev.map((obs) => (obs.id === id ? { ...obs, anulada: true } : obs)),
    );
    setFeedback({
      tipo: modoOffline ? 'offline' : 'exito',
      texto: modoOffline
        ? 'Anulación guardada en el celular.'
        : 'Observación anulada correctamente.',
    });
  }

  const nombreGrupo = carga.grupo?.nombre ?? 'Sin grupo';

  return (
    <div
      className={`flex-1 min-w-0 flex flex-col max-w-[480px] ${
        tabActiva === 'calificaciones' ? 'md:max-w-5xl' : 'md:max-w-4xl'
      } mx-auto w-full pb-44 md:pb-28`}
    >
      {/* Cabecera contextual sticky */}
      <header className="sticky top-0 z-20 bg-light-surface/95 backdrop-blur-sm border-b border-light-outline-variant px-page-margin md:px-gutter-xl py-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
            <Link
              href="/"
              aria-label="Volver a Inicio"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full hover:bg-light-surface-container text-light-on-surface transition-colors duration-state-change shrink-0"
            >
              <AulaIcon name="arrow_back" className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="font-headline text-title-lg text-light-on-surface truncate">
                {carga.materia}
              </h1>
              <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                Grupo {nombreGrupo} · {estudiantes.length}{' '}
                {estudiantes.length === 1 ? 'estudiante' : 'estudiantes'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            {tabActiva === 'asistencia' ? (
              <>
                <label className="sr-only" htmlFor="fecha-salon-input">
                  Fecha de clase
                </label>
                <input
                  id="fecha-salon-input"
                  type="date"
                  value={fechaInput}
                  onChange={(event) => handleCambioFecha(event.target.value)}
                  className="min-h-[40px] rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-sm font-mono text-mono-sm text-light-on-surface focus:border-brand-blue"
                />
              </>
            ) : null}
            <SyncStatusBadge />
          </div>
        </div>

        {/* Pestañas contextuales del salón: Asistencia | Calificaciones */}
        {initialPlanilla && calificacionesAcciones ? (
          <div
            role="tablist"
            aria-label="Secciones del salón"
            className="grid grid-cols-2 sm:inline-flex sm:self-start rounded-md bg-light-surface-container p-1 gap-1 border border-light-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tabActiva === 'asistencia'}
              onClick={() => setTabActiva('asistencia')}
              className={`min-h-[44px] px-gutter-lg rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                tabActiva === 'asistencia'
                  ? 'bg-light-surface-container-low text-light-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Asistencia
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tabActiva === 'calificaciones'}
              onClick={() => setTabActiva('calificaciones')}
              className={`min-h-[44px] px-gutter-lg rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                tabActiva === 'calificaciones'
                  ? 'bg-light-surface-container-low text-light-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Calificaciones
            </button>
          </div>
        ) : null}
      </header>

      {/* Chips horizontales para cambiar entre materias activas */}
      {materiasActivas.length > 1 && (
        <div
          aria-label="Cambiar de materia activa"
          className="px-page-margin md:px-gutter-xl pt-gutter-md flex items-center gap-gutter-sm overflow-x-auto"
        >
          {materiasActivas.map((item) => {
            const active = item.id === carga.id;
            return (
              <Link
                key={item.id}
                href={`/clase/${item.id}?fecha=${fecha}&tab=${tabActiva}`}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap shrink-0 transition-colors duration-state-change ${
                  active
                    ? 'bg-light-primary-container text-light-on-primary-container ring-1 ring-brand-blue'
                    : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: item.color_hex }}
                  className="w-2 h-2 rounded-full shrink-0"
                />
                <span>
                  {item.grupoNombre} · {item.materia}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Contenido principal del salón */}
      <main className="px-page-margin md:px-gutter-xl pt-gutter-lg flex flex-col gap-gutter-md">
        {tabActiva === 'calificaciones' &&
        initialPlanilla &&
        calificacionesAcciones ? (
          <PlanillaCalificacionesView
            asignacionId={carga.id}
            materia={carga.materia}
            grupoNombre={nombreGrupo}
            fechaOperativa={fecha}
            calificacionesDisponibles={calificacionesDisponibles}
            initialPlanilla={initialPlanilla}
            acciones={calificacionesAcciones}
          />
        ) : (
          <>
            {feedback ? (
              <div
                role={feedback.tipo === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={`rounded-md border px-gutter-lg py-gutter-md font-label text-label-lg ${
                  feedback.tipo === 'error'
                    ? 'border-absent-red/30 bg-absent-red-bg text-on-absent-red-bg'
                    : feedback.tipo === 'offline'
                      ? 'border-pending-amber/30 bg-pending-amber-bg text-on-pending-amber-bg'
                      : 'border-sync-green/30 bg-sync-green-bg text-on-sync-green-bg'
                }`}
              >
                {feedback.texto}
              </div>
            ) : null}

            {/* Barra de resumen */}
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-md">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Presente marcado por defecto
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {resumen.presentes} P · {resumen.ausentes} A ·{' '}
                  {resumen.tardanzas} T · {resumen.excusas} E
                </span>
              </div>

              {estudiantes.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setEstudianteObservacion(estudiantes[0] ?? null)
                  }
                  className="min-h-[44px] inline-flex items-center gap-gutter-xs text-light-primary hover:underline px-gutter-sm"
                >
                  <AulaIcon name="edit_note" className="w-4 h-4 shrink-0" />
                  <span className="font-label text-label-sm whitespace-nowrap">
                    + Nota rápida
                  </span>
                </button>
              )}
            </div>

            {estudiantes.length === 0 ? (
              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-sm">
                <p className="font-headline text-title-lg text-light-on-surface">
                  Este grupo aún no tiene estudiantes activos
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Importa la lista de estudiantes desde Gestión para iniciar el pase de lista.
                </p>
                <Link
                  href="/gestion?tab=estudiantes"
                  className="mt-gutter-sm inline-flex min-h-12 items-center justify-center rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary transition-opacity duration-state-change hover:opacity-95"
                >
                  Importar estudiantes
                </Link>
              </div>
            ) : (
              <>
                {/* Buscador instantáneo en cliente */}
                <label className="relative flex items-center w-full">
                  <span className="sr-only">Filtrar estudiante en lista</span>
                  <AulaIcon
                    name="search"
                    className="w-[18px] h-[18px] absolute left-gutter-md text-light-on-surface-variant pointer-events-none"
                  />
                  <input
                    type="search"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder={`Buscar estudiante en ${nombreGrupo} (nombre o #)...`}
                    className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-brand-blue"
                  />
                </label>

                {estudiantesFiltrados.length === 0 ? (
                  <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                    No hay estudiantes que coincidan con &ldquo;{filterText}&rdquo;.
                  </div>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {estudiantesFiltrados.map((estudiante) => (
                      <FilaEstudianteAsistencia
                        key={estudiante.estudiante_id}
                        estudiante={estudiante}
                        pendienteGuardar={pendientesIds.has(
                          estudiante.estudiante_id,
                        )}
                        guardandoFila={
                          guardandoFilaId === estudiante.estudiante_id
                        }
                        onCambiarEstado={handleCambiarEstado}
                        onCambiarExcusa={handleCambiarExcusa}
                        onGuardarExcusa={handleGuardarExcusa}
                        onAbrirObservacion={(est) =>
                          setEstudianteObservacion(est)
                        }
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            <ListaObservacionesDia
              asignacionId={carga.id}
              observaciones={observaciones}
              estudiantes={estudiantes}
              onAnularObservacion={acciones.anularObservacion}
              onObservacionAnulada={handleObservacionAnulada}
            />
          </>
        )}
      </main>

      {/* Barra inferior fija en vivo sobre BottomNav */}
      {tabActiva === 'asistencia' && estudiantes.length > 0 && (
        <div
          className={`fixed bottom-14 md:bottom-0 inset-x-0 ${
            sidebarCollapsed ? 'md:left-20' : 'md:left-60'
          } z-20 bg-light-surface/95 backdrop-blur-sm border-t border-light-outline-variant px-page-margin md:px-gutter-xl py-gutter-md transition-[left] duration-state-change`}
        >
          <div className="max-w-[480px] md:max-w-4xl mx-auto flex items-center justify-between gap-gutter-md">
            <div className="hidden sm:flex flex-col">
              <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                {resumen.presentes} P · {resumen.ausentes} A ·{' '}
                {resumen.tardanzas} T · {resumen.excusas} E
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {cambiosPendientes.length > 0
                  ? `${cambiosPendientes.length} por confirmar`
                  : 'Al día'}
              </span>
            </div>

            <button
              type="button"
              disabled={guardandoLote}
              onClick={handleGuardarPaseLista}
              className="min-h-12 flex-1 sm:flex-initial sm:min-w-[240px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-light-primary text-light-on-primary shadow-sm hover:opacity-95 active:scale-[0.99] transition-all duration-state-change disabled:opacity-60"
            >
              <AulaIcon name="check_circle" className="w-5 h-5 shrink-0" />
              <span className="font-label text-label-lg whitespace-nowrap">
                {guardandoLote ? 'Guardando...' : 'Guardar asistencia'}
              </span>
            </button>
          </div>
        </div>
      )}

      <ObservacionRapidaSheet
        abierto={estudianteObservacion !== null}
        asignacionId={carga.id}
        fecha={fecha}
        nombreGrupo={nombreGrupo}
        estudiante={estudianteObservacion}
        estudiantes={estudiantes}
        onCerrar={() => setEstudianteObservacion(null)}
        onGuardar={acciones.crearObservacionRapida}
        onObservacionCreada={handleObservacionCreada}
      />
    </div>
  );
}
