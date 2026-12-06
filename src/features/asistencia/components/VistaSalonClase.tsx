'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ListaObservacionesDia } from '@/features/observador/components/ListaObservacionesDia';
import { ObservacionRapidaSheet } from '@/features/observador/components/ObservacionRapidaSheet';
import {
  esFechaAulaValida,
  formatearFechaAulaLegible,
} from '@/shared/utils/fechaAula';
import { FilaEstudianteAsistencia } from './FilaEstudianteAsistencia';
import type {
  CargaSalonInfo,
  EstadoAsistenciaUI,
  EstudianteSalonItem,
  ObservacionSalonItem,
  RegistroPaseListaPayload,
  ResumenConteosSalon,
  SalonAcciones,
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

function capitalizar(texto: string): string {
  if (texto.length === 0) return texto;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type VistaSalonClaseProps = {
  carga: CargaSalonInfo;
  fecha: string;
  initialEstudiantes: EstudianteSalonItem[];
  initialObservaciones: ObservacionSalonItem[];
  acciones: SalonAcciones;
};

export function VistaSalonClase({
  carga,
  fecha,
  initialEstudiantes,
  initialObservaciones,
  acciones,
}: VistaSalonClaseProps) {
  const router = useRouter();

  const [estudiantes, setEstudiantes] =
    useState<EstudianteSalonItem[]>(initialEstudiantes);
  const [savedSnapshot, setSavedSnapshot] = useState<
    Record<string, SnapshotEstado>
  >(() => construirMapaSnapshot(initialEstudiantes));
  const [observaciones, setObservaciones] =
    useState<ObservacionSalonItem[]>(initialObservaciones);
  const [fechaInput, setFechaInput] = useState<string>(fecha);

  const [guardandoLote, setGuardandoLote] = useState(false);
  const [guardandoFilaId, setGuardandoFilaId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<BannerFeedback | null>(null);
  const [estudianteObservacion, setEstudianteObservacion] =
    useState<EstudianteSalonItem | null>(null);

  const [prevFecha, setPrevFecha] = useState(fecha);
  const [prevEstudiantesProp, setPrevEstudiantesProp] =
    useState(initialEstudiantes);
  const [prevObservacionesProp, setPrevObservacionesProp] =
    useState(initialObservaciones);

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
  const totalNovedades =
    resumen.ausentes + resumen.tardanzas + resumen.excusas;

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

  const fechaLegible = useMemo(() => {
    try {
      return capitalizar(formatearFechaAulaLegible(fecha));
    } catch {
      return fecha;
    }
  }, [fecha]);

  function handleCambioFecha(nuevaFecha: string) {
    setFechaInput(nuevaFecha);
    if (esFechaAulaValida(nuevaFecha) && nuevaFecha !== fecha) {
      setFeedback(null);
      router.push(`/clase/${carga.id}?fecha=${nuevaFecha}`);
    }
  }

  function handleCambiarEstado(
    estudianteId: string,
    nuevoEstado: EstadoAsistenciaUI,
  ) {
    setFeedback(null);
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
    <div className="space-y-6 pb-24 sm:pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
        >
          <span aria-hidden="true">←</span>
          <span>Mis Clases</span>
        </Link>
      </div>

      <header
        style={{
          borderLeftColor: carga.color_hex,
          borderTopColor: carga.color_hex,
        }}
        className="rounded-2xl border border-slate-200 border-l-[6px] border-t-[6px] bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3.5 py-1 text-sm font-bold text-slate-900">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: carga.color_hex }}
                  className="h-3 w-3 shrink-0 rounded-full"
                />
                <span>{nombreGrupo}</span>
              </span>
              {carga.grupo ? (
                <span className="text-sm font-medium text-slate-500">
                  Año {carga.grupo.anio_lectivo}
                </span>
              ) : null}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {carga.materia}
            </h1>
            <p className="text-base font-medium text-slate-700">
              {fechaLegible}
            </p>
          </div>

          <div className="space-y-1.5 sm:w-56">
            <label
              htmlFor="fecha-salon-input"
              className="block text-sm font-semibold text-slate-700"
            >
              Fecha de clase
            </label>
            <input
              id="fecha-salon-input"
              type="date"
              value={fechaInput}
              onChange={(event) => handleCambioFecha(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
            />
          </div>
        </div>

        <div
          aria-label="Resumen de asistencia"
          className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4"
        >
          <span className="inline-flex min-h-10 items-center rounded-full bg-slate-100 px-3.5 py-1 text-base font-semibold text-slate-900">
            Total: {resumen.total}
          </span>
          <span className="inline-flex min-h-10 items-center rounded-full bg-[#DCFCE7] px-3.5 py-1 text-base font-semibold text-[#166534]">
            Presentes: {resumen.presentes}
          </span>
          <span
            className={`inline-flex min-h-10 items-center rounded-full px-3.5 py-1 text-base font-semibold ${
              totalNovedades > 0
                ? 'bg-[#FEF3C7] text-[#92400E]'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            Novedades: {totalNovedades}
          </span>
          {totalNovedades > 0 ? (
            <span className="text-sm font-medium text-slate-600">
              ({resumen.ausentes} aus. · {resumen.tardanzas} tar. ·{' '}
              {resumen.excusas} exc.)
            </span>
          ) : null}
        </div>
      </header>

      {feedback ? (
        <div
          role={feedback.tipo === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-2xl border px-4 py-3.5 text-base font-semibold ${
            feedback.tipo === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : feedback.tipo === 'offline'
                ? 'border-amber-200 bg-[#FEF3C7] text-[#92400E]'
                : 'border-green-200 bg-[#DCFCE7] text-[#166534]'
          }`}
        >
          {feedback.texto}
        </div>
      ) : null}

      <section aria-labelledby="titulo-pase-lista" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="titulo-pase-lista"
              className="text-2xl font-bold tracking-tight text-slate-900"
            >
              Pase de lista
            </h2>
            <p className="mt-1 text-base text-slate-600">
              Todos inician en <span className="font-semibold">Presente</span>.
              Toca únicamente a quienes tengan novedad.
            </p>
          </div>
        </div>

        {estudiantes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
            <p className="text-lg font-bold text-slate-900">
              Este grupo aún no tiene estudiantes activos
            </p>
            <p className="mt-1 text-base text-slate-600">
              Importa la lista de estudiantes desde la pantalla principal para iniciar el pase de lista.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#3B82F6] px-5 text-base font-semibold text-white transition-colors hover:bg-blue-600"
            >
              Ir a Mis Clases
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {estudiantes.map((estudiante) => (
                <FilaEstudianteAsistencia
                  key={estudiante.estudiante_id}
                  estudiante={estudiante}
                  pendienteGuardar={pendientesIds.has(estudiante.estudiante_id)}
                  guardandoFila={guardandoFilaId === estudiante.estudiante_id}
                  onCambiarEstado={handleCambiarEstado}
                  onCambiarExcusa={handleCambiarExcusa}
                  onGuardarExcusa={handleGuardarExcusa}
                  onAbrirObservacion={(est) => setEstudianteObservacion(est)}
                />
              ))}
            </div>

            <div className="sticky bottom-3 z-20 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg sm:static sm:p-4 sm:shadow-xs">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-base font-medium text-slate-700">
                  {cambiosPendientes.length > 0
                    ? `${cambiosPendientes.length} ${
                        cambiosPendientes.length === 1
                          ? 'cambio pendiente por confirmar'
                          : 'cambios pendientes por confirmar'
                      }`
                    : 'Pase de lista listo para confirmar.'}
                </p>

                <button
                  type="button"
                  disabled={guardandoLote}
                  onClick={handleGuardarPaseLista}
                  className="min-h-12 w-full rounded-xl bg-[#3B82F6] px-6 text-base font-semibold text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:opacity-60 sm:w-auto"
                >
                  {guardandoLote
                    ? 'Guardando pase de lista...'
                    : cambiosPendientes.length > 0
                      ? `Guardar pase de lista (${cambiosPendientes.length})`
                      : 'Guardar pase de lista'}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <ListaObservacionesDia
        asignacionId={carga.id}
        observaciones={observaciones}
        estudiantes={estudiantes}
        onAnularObservacion={acciones.anularObservacion}
        onObservacionAnulada={handleObservacionAnulada}
      />

      <ObservacionRapidaSheet
        abierto={estudianteObservacion !== null}
        asignacionId={carga.id}
        fecha={fecha}
        estudiante={estudianteObservacion}
        onCerrar={() => setEstudianteObservacion(null)}
        onGuardar={acciones.crearObservacionRapida}
        onObservacionCreada={handleObservacionCreada}
      />
    </div>
  );
}
