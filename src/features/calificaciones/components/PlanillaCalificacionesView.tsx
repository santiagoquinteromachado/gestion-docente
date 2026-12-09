'use client';

import { useMemo, useState } from 'react';
import {
  calcularResumenMateriaPeriodo,
  MENSAJE_NOTA_INVALIDA,
  normalizarEntradaNota,
  type CalificacionParaCalculo,
  type EstadoDesempeno,
} from '../services/calculoNotas';
import {
  construirNombreArchivoCsvNotas,
  generarCsvPlanillaNotas,
} from '@/features/calificaciones/services/csvNotas';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { useSidebarCollapsed } from '@/shared/ui/DashboardShell';
import { ModalActividadEvaluativa } from './ModalActividadEvaluativa';
import type {
  ActividadEvaluativaDTO,
  CalificacionDTO,
  CalificacionesAcciones,
  PlanillaPeriodoDTO,
} from './types';

type PlanillaCalificacionesViewProps = {
  asignacionId: string;
  materia: string;
  grupoNombre: string;
  fechaOperativa: string;
  calificacionesDisponibles: boolean;
  initialPlanilla: PlanillaPeriodoDTO;
  acciones: CalificacionesAcciones;
};

type BannerFeedback = {
  tipo: 'exito' | 'error';
  texto: string;
};

type ValidacionCeldaNota =
  | { estado: 'vacio' }
  | { estado: 'valido'; valor: number }
  | { estado: 'invalido'; error: string };

const ETIQUETA_ESTADO: Record<EstadoDesempeno, string> = {
  APROBADO: 'Aprobado',
  EN_RIESGO: 'En riesgo',
  SIN_NOTAS: 'Sin notas',
};

function formatearNumeroLista(numero: number): string {
  return String(numero).padStart(2, '0');
}

function formatearPorcentaje(porcentaje: number): string {
  const rounded = Math.round(porcentaje * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function validarTextoNota(texto: string): ValidacionCeldaNota {
  const resultado = normalizarEntradaNota(texto);
  if (!resultado.ok) {
    return {
      estado: 'invalido',
      error: resultado.error,
    };
  }

  if (resultado.vacio) {
    return { estado: 'vacio' };
  }

  return { estado: 'valido', valor: resultado.valor };
}

function construirMapaNotasGuardadas(
  calificaciones: ReadonlyArray<CalificacionDTO>,
): Record<string, Record<string, number>> {
  const mapa: Record<string, Record<string, number>> = {};
  for (const cal of calificaciones) {
    if (!mapa[cal.actividad_id]) {
      mapa[cal.actividad_id] = {};
    }
    mapa[cal.actividad_id][cal.estudiante_id] = Number(cal.nota);
  }
  return mapa;
}

function claseBadgeEstado(estado: EstadoDesempeno): string {
  switch (estado) {
    case 'APROBADO':
      return 'bg-sync-green-bg text-on-sync-green-bg';
    case 'EN_RIESGO':
      return 'bg-absent-red-bg text-on-absent-red-bg';
    case 'SIN_NOTAS':
    default:
      return 'bg-light-surface-container text-light-on-surface-variant';
  }
}

export function PlanillaCalificacionesView({
  asignacionId,
  materia,
  grupoNombre,
  fechaOperativa,
  calificacionesDisponibles,
  initialPlanilla,
  acciones,
}: PlanillaCalificacionesViewProps) {
  const sidebarCollapsed = useSidebarCollapsed();

  const [planilla, setPlanilla] = useState<PlanillaPeriodoDTO>(initialPlanilla);
  const [borradoresNotas, setBorradoresNotas] = useState<
    Record<string, Record<string, string>>
  >({});
  const [actividadMovilId, setActividadMovilId] = useState<string>(
    initialPlanilla.actividades[0]?.id ?? '',
  );
  const [estudiantesExpandidoIds, setEstudiantesExpandidoIds] = useState<
    Record<string, boolean>
  >({});

  const [cargandoPeriodo, setCargandoPeriodo] = useState(false);
  const [periodoPendienteConfirmar, setPeriodoPendienteConfirmar] = useState<
    number | null
  >(null);
  const [guardandoNotas, setGuardandoNotas] = useState(false);
  const [eliminandoActividadId, setEliminandoActividadId] = useState<
    string | null
  >(null);
  const [actividadPorEliminar, setActividadPorEliminar] =
    useState<ActividadEvaluativaDTO | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [actividadEditar, setActividadEditar] =
    useState<ActividadEvaluativaDTO | null>(null);
  const [feedback, setFeedback] = useState<BannerFeedback | null>(null);

  const [prevInitialPlanilla, setPrevInitialPlanilla] =
    useState(initialPlanilla);
  if (initialPlanilla !== prevInitialPlanilla) {
    setPrevInitialPlanilla(initialPlanilla);
    setPlanilla(initialPlanilla);
    setBorradoresNotas({});
    setActividadMovilId(initialPlanilla.actividades[0]?.id ?? '');
    setPeriodoPendienteConfirmar(null);
    setActividadPorEliminar(null);
  }

  const notasGuardadasPorActividad = useMemo(
    () => construirMapaNotasGuardadas(planilla.calificaciones),
    [planilla.calificaciones],
  );

  const analisisBorradores = useMemo(() => {
    const erroresPorCelda: Record<string, string> = {};
    const pendientesUpsertPorActividad: Record<
      string,
      Array<{ estudiante_id: string; nota: number }>
    > = {};
    const pendientesEliminar: Array<{
      actividad_id: string;
      estudiante_id: string;
    }> = [];
    let totalCambios = 0;

    for (const actividad of planilla.actividades) {
      const borradoresActividad = borradoresNotas[actividad.id];
      if (!borradoresActividad) continue;

      for (const estudiante of planilla.estudiantes) {
        if (!(estudiante.id in borradoresActividad)) {
          continue;
        }

        const texto = borradoresActividad[estudiante.id];
        const notaGuardada =
          notasGuardadasPorActividad[actividad.id]?.[estudiante.id];
        const validacion = validarTextoNota(texto);

        if (validacion.estado === 'invalido') {
          erroresPorCelda[`${actividad.id}:${estudiante.id}`] =
            validacion.error;
          totalCambios += 1;
          continue;
        }

        if (validacion.estado === 'vacio') {
          if (notaGuardada !== undefined) {
            pendientesEliminar.push({
              actividad_id: actividad.id,
              estudiante_id: estudiante.id,
            });
            totalCambios += 1;
          }
          continue;
        }

        if (
          notaGuardada === undefined ||
          Math.abs(validacion.valor - notaGuardada) > 1e-6
        ) {
          if (!pendientesUpsertPorActividad[actividad.id]) {
            pendientesUpsertPorActividad[actividad.id] = [];
          }
          pendientesUpsertPorActividad[actividad.id].push({
            estudiante_id: estudiante.id,
            nota: validacion.valor,
          });
          totalCambios += 1;
        }
      }
    }

    return {
      erroresPorCelda,
      pendientesUpsertPorActividad,
      pendientesEliminar,
      totalCambios,
      totalErrores: Object.keys(erroresPorCelda).length,
    };
  }, [
    borradoresNotas,
    notasGuardadasPorActividad,
    planilla.actividades,
    planilla.estudiantes,
  ]);

  const calificacionesEfectivas = useMemo<CalificacionParaCalculo[]>(() => {
    const lista: CalificacionParaCalculo[] = [];

    for (const actividad of planilla.actividades) {
      for (const estudiante of planilla.estudiantes) {
        const tieneBorrador =
          borradoresNotas[actividad.id] !== undefined &&
          estudiante.id in borradoresNotas[actividad.id];
        const notaGuardada =
          notasGuardadasPorActividad[actividad.id]?.[estudiante.id];

        if (tieneBorrador) {
          const validacion = validarTextoNota(
            borradoresNotas[actividad.id][estudiante.id],
          );
          if (validacion.estado === 'valido') {
            lista.push({
              actividad_id: actividad.id,
              estudiante_id: estudiante.id,
              nota: validacion.valor,
            });
          } else if (
            validacion.estado === 'invalido' &&
            notaGuardada !== undefined
          ) {
            lista.push({
              actividad_id: actividad.id,
              estudiante_id: estudiante.id,
              nota: notaGuardada,
            });
          }
        } else if (notaGuardada !== undefined) {
          lista.push({
            actividad_id: actividad.id,
            estudiante_id: estudiante.id,
            nota: notaGuardada,
          });
        }
      }
    }

    return lista;
  }, [
    borradoresNotas,
    notasGuardadasPorActividad,
    planilla.actividades,
    planilla.estudiantes,
  ]);

  const resumenVivo = useMemo(
    () =>
      calcularResumenMateriaPeriodo({
        estudiantesIds: planilla.estudiantes.map((e) => e.id),
        actividades: planilla.actividades,
        calificaciones: calificacionesEfectivas,
        notaAprobatoria: planilla.configuracion.nota_aprobatoria,
      }),
    [
      calificacionesEfectivas,
      planilla.actividades,
      planilla.configuracion.nota_aprobatoria,
      planilla.estudiantes,
    ],
  );

  const periodosDisponibles = useMemo(
    () =>
      Array.from(
        { length: planilla.configuracion.cantidad_periodos },
        (_, idx) => idx + 1,
      ),
    [planilla.configuracion.cantidad_periodos],
  );

  const actividadMovilActiva = useMemo(() => {
    if (planilla.actividades.length === 0) return null;
    return (
      planilla.actividades.find((act) => act.id === actividadMovilId) ??
      planilla.actividades[0]
    );
  }, [actividadMovilId, planilla.actividades]);

  const periodoAlCien = resumenVivo.porcentajeConfigurado >= 100;
  const hayCambiosPendientes = analisisBorradores.totalCambios > 0;

  function obtenerValorCelda(actividadId: string, estudianteId: string): string {
    const borrador = borradoresNotas[actividadId]?.[estudianteId];
    if (borrador !== undefined) {
      return borrador;
    }
    const guardada = notasGuardadasPorActividad[actividadId]?.[estudianteId];
    return guardada !== undefined ? guardada.toFixed(1) : '';
  }

  function handleCambiarNotaCelda(
    actividadId: string,
    estudianteId: string,
    nuevoTexto: string,
  ) {
    setFeedback(null);
    setBorradoresNotas((prev) => ({
      ...prev,
      [actividadId]: {
        ...(prev[actividadId] ?? {}),
        [estudianteId]: nuevoTexto,
      },
    }));
  }

  function handleConfirmarNotaCelda(
    actividadId: string,
    estudianteId: string,
  ) {
    const borrador = borradoresNotas[actividadId]?.[estudianteId];
    if (borrador === undefined) {
      return;
    }

    const resultado = normalizarEntradaNota(borrador);
    if (!resultado.ok) {
      return;
    }

    const textoNormalizado = resultado.vacio ? '' : resultado.textoNormalizado;
    if (textoNormalizado === borrador) {
      return;
    }

    setBorradoresNotas((prev) => ({
      ...prev,
      [actividadId]: {
        ...(prev[actividadId] ?? {}),
        [estudianteId]: textoNormalizado,
      },
    }));
  }

  async function cargarPeriodo(nuevoPeriodo: number) {
    if (cargandoPeriodo) return;
    setFeedback(null);
    setPeriodoPendienteConfirmar(null);
    setActividadPorEliminar(null);
    setCargandoPeriodo(true);

    try {
      const resultado = await acciones.obtenerPlanillaPeriodo({
        asignacion_id: asignacionId,
        periodo: nuevoPeriodo,
      });

      if (!resultado.ok) {
        setFeedback({ tipo: 'error', texto: resultado.error });
        return;
      }

      setPlanilla(resultado.data);
      setBorradoresNotas({});
      setActividadMovilId(resultado.data.actividades[0]?.id ?? '');
    } catch {
      setFeedback({
        tipo: 'error',
        texto: 'No fue posible cargar las calificaciones de este periodo.',
      });
    } finally {
      setCargandoPeriodo(false);
    }
  }

  function handleSolicitarCambioPeriodo(nuevoPeriodo: number) {
    if (nuevoPeriodo === planilla.periodo || cargandoPeriodo) {
      return;
    }

    if (hayCambiosPendientes) {
      setPeriodoPendienteConfirmar(nuevoPeriodo);
      return;
    }

    void cargarPeriodo(nuevoPeriodo);
  }

  async function handleGuardarNotas() {
    setFeedback(null);

    if (analisisBorradores.totalErrores > 0) {
      const primerError = Object.values(analisisBorradores.erroresPorCelda)[0];
      setFeedback({
        tipo: 'error',
        texto:
          primerError ??
          'Corrige las notas marcadas antes de guardar (escala 1.0 a 5.0 con máximo 1 decimal).',
      });
      return;
    }

    if (analisisBorradores.totalCambios === 0) {
      return;
    }

    setGuardandoNotas(true);
    try {
      let calificacionesActualizadas = [...planilla.calificaciones];

      for (const [actividadId, items] of Object.entries(
        analisisBorradores.pendientesUpsertPorActividad,
      )) {
        if (items.length === 0) continue;

        const resultado = await acciones.registrarCalificacionesLote({
          asignacion_id: asignacionId,
          actividad_id: actividadId,
          calificaciones: items,
        });

        if (!resultado.ok) {
          setFeedback({ tipo: 'error', texto: resultado.error });
          return;
        }

        const mapaNuevas = new Map<string, CalificacionDTO>();
        for (const item of resultado.data) {
          mapaNuevas.set(`${item.actividad_id}:${item.estudiante_id}`, item);
        }

        calificacionesActualizadas = calificacionesActualizadas.filter(
          (cal) => !mapaNuevas.has(`${cal.actividad_id}:${cal.estudiante_id}`),
        );
        calificacionesActualizadas.push(...resultado.data);
      }

      for (const item of analisisBorradores.pendientesEliminar) {
        const resultado = await acciones.eliminarCalificacion({
          asignacion_id: asignacionId,
          actividad_id: item.actividad_id,
          estudiante_id: item.estudiante_id,
        });

        if (!resultado.ok) {
          setFeedback({ tipo: 'error', texto: resultado.error });
          return;
        }

        calificacionesActualizadas = calificacionesActualizadas.filter(
          (cal) =>
            !(
              cal.actividad_id === item.actividad_id &&
              cal.estudiante_id === item.estudiante_id
            ),
        );
      }

      setPlanilla((prev) => ({
        ...prev,
        calificaciones: calificacionesActualizadas,
      }));
      setBorradoresNotas({});
      setFeedback({
        tipo: 'exito',
        texto: 'Calificaciones guardadas correctamente.',
      });
    } catch {
      setFeedback({
        tipo: 'error',
        texto: 'No fue posible guardar las calificaciones. Intenta de nuevo.',
      });
    } finally {
      setGuardandoNotas(false);
    }
  }

  function handleActividadGuardada(
    actividad: ActividadEvaluativaDTO,
    esEdicion: boolean,
  ) {
    setFeedback({
      tipo: 'exito',
      texto: esEdicion
        ? `Actividad "${actividad.nombre}" actualizada.`
        : `Actividad "${actividad.nombre}" agregada al Periodo ${planilla.periodo}.`,
    });

    setPlanilla((prev) => {
      const actividadesActualizadas = esEdicion
        ? prev.actividades.map((item) =>
            item.id === actividad.id ? actividad : item,
          )
        : [...prev.actividades, actividad];

      return {
        ...prev,
        actividades: actividadesActualizadas,
      };
    });

    setActividadMovilId(actividad.id);
  }

  async function handleConfirmarEliminarActividad() {
    if (!actividadPorEliminar || eliminandoActividadId) return;

    const objetivo = actividadPorEliminar;
    setEliminandoActividadId(objetivo.id);
    setFeedback(null);

    try {
      const resultado = await acciones.eliminarActividadEvaluativa({
        id: objetivo.id,
        asignacion_id: asignacionId,
      });

      if (!resultado.ok) {
        setFeedback({ tipo: 'error', texto: resultado.error });
        return;
      }

      const restantes = planilla.actividades.filter(
        (act) => act.id !== objetivo.id,
      );

      setPlanilla((prev) => ({
        ...prev,
        actividades: restantes,
        calificaciones: prev.calificaciones.filter(
          (cal) => cal.actividad_id !== objetivo.id,
        ),
      }));

      setBorradoresNotas((prev) => {
        if (!(objetivo.id in prev)) return prev;
        const copia = { ...prev };
        delete copia[objetivo.id];
        return copia;
      });

      if (actividadMovilId === objetivo.id) {
        setActividadMovilId(restantes[0]?.id ?? '');
      }

      setActividadPorEliminar(null);
      setFeedback({
        tipo: 'exito',
        texto: `Actividad "${objetivo.nombre}" eliminada.`,
      });
    } catch {
      setFeedback({
        tipo: 'error',
        texto: 'No fue posible eliminar la actividad evaluativa.',
      });
    } finally {
      setEliminandoActividadId(null);
    }
  }

  function handleExportarCsv() {
    if (typeof window === 'undefined') return;

    const notasPorEstudianteId: Record<
      string,
      Record<string, number | null | undefined>
    > = {};

    for (const cal of calificacionesEfectivas) {
      if (!notasPorEstudianteId[cal.estudiante_id]) {
        notasPorEstudianteId[cal.estudiante_id] = {};
      }
      notasPorEstudianteId[cal.estudiante_id][cal.actividad_id] = cal.nota;
    }

    const csv = generarCsvPlanillaNotas({
      materia,
      grupoNombre,
      periodo: planilla.periodo,
      notaAprobatoria: planilla.configuracion.nota_aprobatoria,
      porcentajeConfigurado: resumenVivo.porcentajeConfigurado,
      actividades: planilla.actividades.map((act) => ({
        id: act.id,
        nombre: act.nombre,
        porcentaje: act.porcentaje,
      })),
      estudiantes: planilla.estudiantes.map((est) => ({
        numero_lista: est.numero_lista,
        nombre_completo: est.nombre_completo,
        notasPorActividadId: notasPorEstudianteId[est.id] ?? {},
        resumen: resumenVivo.porEstudiante[est.id] ?? {
          porcentajeEvaluado: 0,
          definitivaAcumulada: null,
          promedioProyectado: null,
          actividadesCalificadas: 0,
          estado: 'SIN_NOTAS',
        },
      })),
    });

    const nombreArchivo = construirNombreArchivoCsvNotas(
      materia,
      grupoNombre,
      planilla.periodo,
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {!calificacionesDisponibles ? (
        <div
          role="alert"
          className="rounded-lg border border-pending-amber/40 bg-pending-amber-bg px-gutter-lg py-gutter-md text-on-pending-amber-bg flex flex-col gap-gutter-xs"
        >
          <p className="font-headline text-title-md">
            Módulo de calificaciones pendiente de migración SQL
          </p>
          <p className="font-body text-body-md">
            Ejecuta el script{' '}
            <code className="font-mono text-mono-sm font-semibold">
              supabase/calificaciones_migration.sql
            </code>{' '}
            en Supabase Cloud para habilitar actividades y notas. El pase de lista y las observaciones siguen funcionando con normalidad.
          </p>
        </div>
      ) : null}

      {feedback ? (
        <div
          role={feedback.tipo === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-md border px-gutter-lg py-gutter-md font-label text-label-lg ${
            feedback.tipo === 'error'
              ? 'border-absent-red/30 bg-absent-red-bg text-on-absent-red-bg'
              : 'border-sync-green/30 bg-sync-green-bg text-on-sync-green-bg'
          }`}
        >
          {feedback.texto}
        </div>
      ) : null}

      {/* Cabecera operativa del periodo */}
      <section
        aria-label="Controles del periodo de calificaciones"
        className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          {/* Selector dinámico de periodo */}
          <div
            role="group"
            aria-label="Seleccionar periodo académico"
            className="flex flex-wrap items-center gap-gutter-xs"
          >
            {periodosDisponibles.map((numeroPeriodo) => {
              const activo = planilla.periodo === numeroPeriodo;
              return (
                <button
                  key={numeroPeriodo}
                  type="button"
                  disabled={!calificacionesDisponibles || cargandoPeriodo}
                  aria-pressed={activo}
                  onClick={() => handleSolicitarCambioPeriodo(numeroPeriodo)}
                  className={`min-h-[44px] px-gutter-md rounded-md font-label text-label-lg transition-colors duration-state-change disabled:opacity-60 ${
                    activo
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'border border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container'
                  }`}
                >
                  Periodo {numeroPeriodo}
                </button>
              );
            })}
          </div>

          {/* Botones de acción */}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              disabled={!calificacionesDisponibles || periodoAlCien || cargandoPeriodo}
              onClick={() => {
                setActividadEditar(null);
                setModalAbierto(true);
              }}
              className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 transition-opacity duration-state-change disabled:opacity-50"
            >
              <AulaIcon name="add" className="w-5 h-5 shrink-0" />
              <span>Nueva actividad</span>
            </button>

            <button
              type="button"
              disabled={
                !calificacionesDisponibles ||
                planilla.estudiantes.length === 0 ||
                cargandoPeriodo
              }
              onClick={handleExportarCsv}
              className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change disabled:opacity-50"
            >
              <AulaIcon name="download" className="w-5 h-5 shrink-0" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Barra de progreso del porcentaje configurado */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Porcentaje configurado del periodo
            </span>
            <span className="font-mono text-mono-sm font-semibold text-light-on-surface tabular-nums">
              {formatearPorcentaje(resumenVivo.porcentajeConfigurado)}% / 100%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Porcentaje configurado del periodo"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(
              100,
              Math.round(resumenVivo.porcentajeConfigurado),
            )}
            className="h-2.5 w-full rounded-full bg-light-surface-container-high overflow-hidden"
          >
            <div
              style={{
                width: `${Math.min(100, resumenVivo.porcentajeConfigurado)}%`,
              }}
              className={`h-full rounded-full transition-all duration-state-change ${
                periodoAlCien ? 'bg-sync-green' : 'bg-brand-blue'
              }`}
            />
          </div>
          {periodoAlCien ? (
            <p className="font-label text-label-sm text-on-sync-green-bg">
              Periodo al 100%. Edita o elimina una actividad existente si necesitas redistribuir pesos.
            </p>
          ) : null}
        </div>

        {/* Resumen compacto del periodo */}
        <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-xs">
          <div className="rounded-md border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Promedio general
            </span>
            <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
              {resumenVivo.promedioGeneral !== null
                ? resumenVivo.promedioGeneral.toFixed(1)
                : '—'}
            </span>
          </div>

          <div className="rounded-md border border-sync-green/30 bg-sync-green-bg px-gutter-md py-gutter-sm flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-on-sync-green-bg">
              Aprobados
            </span>
            <span className="font-mono text-title-lg text-on-sync-green-bg tabular-nums">
              {resumenVivo.aprobados}
            </span>
          </div>

          <div className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-sm flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-on-absent-red-bg">
              En riesgo
            </span>
            <span className="font-mono text-title-lg text-on-absent-red-bg tabular-nums">
              {resumenVivo.enRiesgo}
            </span>
          </div>
        </div>
      </section>

      {/* Aviso de cambio de periodo con cambios sin guardar */}
      {periodoPendienteConfirmar !== null ? (
        <div
          role="alert"
          className="rounded-lg border border-pending-amber/40 bg-pending-amber-bg p-gutter-md text-on-pending-amber-bg flex flex-wrap items-center justify-between gap-gutter-sm"
        >
          <p className="font-body text-body-md">
            Tienes cambios sin guardar en el Periodo {planilla.periodo}. ¿Deseas descartarlos y abrir el Periodo {periodoPendienteConfirmar}?
          </p>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setPeriodoPendienteConfirmar(null)}
              className="min-h-[44px] rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-light-on-surface"
            >
              Seguir aquí
            </button>
            <button
              type="button"
              onClick={() => void cargarPeriodo(periodoPendienteConfirmar)}
              className="min-h-[44px] rounded-md bg-light-primary px-gutter-md font-label text-label-sm text-light-on-primary"
            >
              Descartar y cambiar
            </button>
          </div>
        </div>
      ) : null}

      {/* Confirmación en línea para eliminar actividad */}
      {actividadPorEliminar ? (
        <div
          role="alert"
          className="rounded-lg border border-absent-red/40 bg-absent-red-bg p-gutter-md text-on-absent-red-bg flex flex-wrap items-center justify-between gap-gutter-sm"
        >
          <p className="font-body text-body-md">
            ¿Eliminar la actividad{' '}
            <strong className="font-semibold">
              &ldquo;{actividadPorEliminar.nombre}&rdquo;
            </strong>{' '}
            ({formatearPorcentaje(actividadPorEliminar.porcentaje)}%) y todas sus calificaciones registradas?
          </p>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              disabled={eliminandoActividadId !== null}
              onClick={() => setActividadPorEliminar(null)}
              className="min-h-[44px] rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-light-on-surface"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={eliminandoActividadId !== null}
              onClick={() => void handleConfirmarEliminarActividad()}
              className="min-h-[44px] rounded-md bg-absent-red px-gutter-md font-label text-label-sm text-light-on-primary disabled:opacity-60"
            >
              {eliminandoActividadId ? 'Eliminando...' : 'Confirmar eliminar'}
            </button>
          </div>
        </div>
      ) : null}

      {cargandoPeriodo ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant"
        >
          Cargando planilla del periodo...
        </div>
      ) : planilla.estudiantes.length === 0 ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-xs">
          <p className="font-headline text-title-lg text-light-on-surface">
            Este grupo aún no tiene estudiantes activos
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Importa la lista de estudiantes desde Gestión para registrar calificaciones.
          </p>
        </div>
      ) : planilla.actividades.length === 0 ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-sm">
          <p className="font-headline text-title-lg text-light-on-surface">
            Sin actividades evaluativas en el Periodo {planilla.periodo}
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Crea la primera actividad (por ejemplo, Taller, Quiz o Evaluación) asignando su porcentaje sobre el 100% del periodo.
          </p>
          {calificacionesDisponibles ? (
            <button
              type="button"
              onClick={() => {
                setActividadEditar(null);
                setModalAbierto(true);
              }}
              className="mt-gutter-xs min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95"
            >
              <AulaIcon name="add" className="w-5 h-5 shrink-0" />
              <span>Crear primera actividad</span>
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {analisisBorradores.totalErrores > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-absent-red/35 bg-absent-red-bg px-gutter-lg py-gutter-md text-on-absent-red-bg flex flex-col gap-gutter-xs"
            >
              <p className="font-headline text-title-md tabular-nums">
                {analisisBorradores.totalErrores === 1
                  ? 'Hay 1 celda con nota inválida'
                  : `Hay ${analisisBorradores.totalErrores} celdas con notas inválidas`}
              </p>
              <p className="font-body text-body-md">{MENSAJE_NOTA_INVALIDA}</p>
            </div>
          ) : null}

          {/* Barra superior de cambios pendientes en escritorio */}
          {hayCambiosPendientes ? (
            <div className="hidden md:flex items-center justify-between gap-gutter-md rounded-lg border border-pending-amber/40 bg-pending-amber-bg px-gutter-lg py-gutter-sm text-on-pending-amber-bg">
              <span className="font-label text-label-lg tabular-nums">
                Cambios sin guardar ({analisisBorradores.totalCambios}{' '}
                {analisisBorradores.totalCambios === 1 ? 'celda' : 'celdas'})
              </span>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  disabled={guardandoNotas}
                  onClick={() => {
                    setBorradoresNotas({});
                    setFeedback(null);
                  }}
                  className="min-h-[44px] rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-light-on-surface"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  disabled={guardandoNotas}
                  onClick={() => void handleGuardarNotas()}
                  className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 disabled:opacity-60"
                >
                  <AulaIcon name="check_circle" className="w-5 h-5 shrink-0" />
                  <span>{guardandoNotas ? 'Guardando...' : 'Guardar notas'}</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* Vista Escritorio: Matriz de calificaciones */}
          <div className="hidden md:block rounded-lg border border-light-outline-variant bg-light-surface-container-low shadow-sm overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container">
                  <th className="py-gutter-md px-gutter-md font-label text-label-sm text-light-on-surface-variant w-14">
                    N°
                  </th>
                  <th className="py-gutter-md px-gutter-md font-label text-label-sm text-light-on-surface-variant min-w-[180px]">
                    Estudiante
                  </th>
                  {planilla.actividades.map((actividad) => (
                    <th
                      key={actividad.id}
                      className="py-gutter-sm px-gutter-sm font-label text-label-sm text-light-on-surface min-w-[144px] align-top"
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex items-start justify-between gap-1">
                          <span className="font-headline text-label-lg text-light-on-surface line-clamp-2">
                            {actividad.nombre}
                          </span>
                          <div className="flex items-center shrink-0">
                            <button
                              type="button"
                              aria-label={`Editar ${actividad.nombre}`}
                              onClick={() => {
                                setActividadEditar(actividad);
                                setModalAbierto(true);
                              }}
                              className="p-1.5 rounded-md text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface"
                            >
                              <AulaIcon name="pencil" className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${actividad.nombre}`}
                              onClick={() => setActividadPorEliminar(actividad)}
                              className="p-1.5 rounded-md text-light-on-surface-variant hover:bg-absent-red-bg hover:text-on-absent-red-bg"
                            >
                              <AulaIcon name="trash" className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-1 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          <span>{formatearPorcentaje(actividad.porcentaje)}%</span>
                          <span>{actividad.fecha}</span>
                        </div>
                      </div>
                    </th>
                  ))}
                  <th className="py-gutter-md px-gutter-md font-label text-label-sm text-light-on-surface-variant text-right whitespace-nowrap">
                    % Eval.
                  </th>
                  <th className="py-gutter-md px-gutter-md font-label text-label-sm text-light-on-surface-variant text-right whitespace-nowrap">
                    Def. acum.
                  </th>
                  <th className="py-gutter-md px-gutter-md font-label text-label-sm text-light-on-surface-variant text-right whitespace-nowrap">
                    Proyectada / Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {planilla.estudiantes.map((estudiante) => {
                  const resumenEst = resumenVivo.porEstudiante[estudiante.id] ?? {
                    porcentajeEvaluado: 0,
                    definitivaAcumulada: null,
                    promedioProyectado: null,
                    actividadesCalificadas: 0,
                    estado: 'SIN_NOTAS' as EstadoDesempeno,
                  };

                  return (
                    <tr
                      key={estudiante.id}
                      className="hover:bg-light-surface/60 transition-colors duration-state-change"
                    >
                      <td className="py-gutter-sm px-gutter-md font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {formatearNumeroLista(estudiante.numero_lista)}
                      </td>
                      <td className="py-gutter-sm px-gutter-md font-body text-body-md font-medium text-light-on-surface">
                        {estudiante.nombre_completo}
                      </td>
                      {planilla.actividades.map((actividad) => {
                        const valor = obtenerValorCelda(
                          actividad.id,
                          estudiante.id,
                        );
                        const errorCelda =
                          analisisBorradores.erroresPorCelda[
                            `${actividad.id}:${estudiante.id}`
                          ];

                        return (
                          <td
                            key={actividad.id}
                            className="py-gutter-xs px-gutter-sm align-top"
                          >
                            <input
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              aria-label={`Nota de ${estudiante.nombre_completo} en ${actividad.nombre}`}
                              aria-invalid={Boolean(errorCelda)}
                              value={valor}
                              onChange={(event) =>
                                handleCambiarNotaCelda(
                                  actividad.id,
                                  estudiante.id,
                                  event.target.value,
                                )
                              }
                              onBlur={() =>
                                handleConfirmarNotaCelda(
                                  actividad.id,
                                  estudiante.id,
                                )
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  handleConfirmarNotaCelda(
                                    actividad.id,
                                    estudiante.id,
                                  );
                                }
                              }}
                              title={errorCelda}
                              placeholder="—"
                              className={`min-h-[44px] w-24 rounded-md border px-gutter-sm font-mono text-body-md text-center tabular-nums bg-light-surface text-light-on-surface focus:border-brand-blue ${
                                errorCelda
                                  ? 'border-absent-red bg-absent-red-bg text-on-absent-red-bg'
                                  : 'border-light-outline-variant'
                              }`}
                            />
                            {errorCelda ? (
                              <p
                                role="alert"
                                className="mt-1 max-w-[160px] font-label text-label-sm text-on-absent-red-bg leading-tight"
                              >
                                {errorCelda}
                              </p>
                            ) : null}
                          </td>
                        );
                      })}
                      <td className="py-gutter-sm px-gutter-md text-right font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {formatearPorcentaje(resumenEst.porcentajeEvaluado)}%
                      </td>
                      <td className="py-gutter-sm px-gutter-md text-right font-mono text-body-md font-semibold text-light-on-surface tabular-nums">
                        {resumenEst.definitivaAcumulada !== null
                          ? resumenEst.definitivaAcumulada.toFixed(1)
                          : '—'}
                      </td>
                      <td className="py-gutter-sm px-gutter-md text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-gutter-xs">
                          <span className="font-mono text-body-md font-semibold text-light-on-surface tabular-nums">
                            {resumenEst.promedioProyectado !== null
                              ? resumenEst.promedioProyectado.toFixed(1)
                              : '—'}
                          </span>
                          <span
                            className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${claseBadgeEstado(
                              resumenEst.estado,
                            )}`}
                          >
                            {ETIQUETA_ESTADO[resumenEst.estado]}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Vista Móvil: Chips de actividad + Tarjetas de estudiante */}
          <div className="md:hidden flex flex-col gap-gutter-md">
            {/* Chips horizontales de actividad activa */}
            <div
              role="group"
              aria-label="Seleccionar actividad evaluativa"
              className="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs"
            >
              {planilla.actividades.map((actividad) => {
                const activa = actividadMovilActiva?.id === actividad.id;
                return (
                  <button
                    key={actividad.id}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => setActividadMovilId(actividad.id)}
                    className={`min-h-[44px] inline-flex items-center gap-gutter-xs px-gutter-md rounded-full font-label text-label-sm whitespace-nowrap shrink-0 transition-colors duration-state-change ${
                      activa
                        ? 'bg-light-primary-container text-light-on-primary-container ring-1 ring-brand-blue'
                        : 'border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant'
                    }`}
                  >
                    <span>{actividad.nombre}</span>
                    <span className="font-mono text-mono-sm tabular-nums">
                      ({formatearPorcentaje(actividad.porcentaje)}%)
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Cabecera de la actividad seleccionada en móvil */}
            {actividadMovilActiva ? (
              <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div className="min-w-0">
                  <p className="font-headline text-title-md text-light-on-surface truncate">
                    {actividadMovilActiva.nombre}
                  </p>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    Peso: {formatearPorcentaje(actividadMovilActiva.porcentaje)}% ·{' '}
                    {actividadMovilActiva.fecha}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Editar ${actividadMovilActiva.nombre}`}
                    onClick={() => {
                      setActividadEditar(actividadMovilActiva);
                      setModalAbierto(true);
                    }}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface"
                  >
                    <AulaIcon name="pencil" className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${actividadMovilActiva.nombre}`}
                    onClick={() =>
                      setActividadPorEliminar(actividadMovilActiva)
                    }
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-light-outline-variant bg-light-surface text-on-absent-red-bg"
                  >
                    <AulaIcon name="trash" className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : null}

            {/* Tarjetas por estudiante */}
            <div className="flex flex-col gap-gutter-sm">
              {planilla.estudiantes.map((estudiante) => {
                const resumenEst = resumenVivo.porEstudiante[estudiante.id] ?? {
                  porcentajeEvaluado: 0,
                  definitivaAcumulada: null,
                  promedioProyectado: null,
                  actividadesCalificadas: 0,
                  estado: 'SIN_NOTAS' as EstadoDesempeno,
                };
                const expandido = Boolean(
                  estudiantesExpandidoIds[estudiante.id],
                );
                const actividadId = actividadMovilActiva?.id ?? '';
                const valorActual = actividadId
                  ? obtenerValorCelda(actividadId, estudiante.id)
                  : '';
                const errorCelda = actividadId
                  ? analisisBorradores.erroresPorCelda[
                      `${actividadId}:${estudiante.id}`
                    ]
                  : undefined;

                return (
                  <article
                    key={estudiante.id}
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-md shadow-sm flex flex-col gap-gutter-sm"
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span className="font-mono text-mono-sm font-semibold px-gutter-sm py-1 rounded-md bg-light-surface-container text-light-on-surface tabular-nums shrink-0">
                          {formatearNumeroLista(estudiante.numero_lista)}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-body text-body-lg font-medium text-light-on-surface truncate">
                            {estudiante.nombre_completo}
                          </h3>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            Acum:{' '}
                            {resumenEst.definitivaAcumulada !== null
                              ? resumenEst.definitivaAcumulada.toFixed(1)
                              : '—'}{' '}
                            · Proy:{' '}
                            {resumenEst.promedioProyectado !== null
                              ? resumenEst.promedioProyectado.toFixed(1)
                              : '—'}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center px-gutter-sm py-1 rounded-full font-label text-label-sm shrink-0 ${claseBadgeEstado(
                          resumenEst.estado,
                        )}`}
                      >
                        {ETIQUETA_ESTADO[resumenEst.estado]}
                      </span>
                    </div>

                    {actividadMovilActiva ? (
                      <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
                        <label
                          htmlFor={`nota-movil-${actividadMovilActiva.id}-${estudiante.id}`}
                          className="font-label text-label-sm text-light-on-surface-variant"
                        >
                          Nota en {actividadMovilActiva.nombre}
                        </label>
                        <input
                          id={`nota-movil-${actividadMovilActiva.id}-${estudiante.id}`}
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          aria-invalid={Boolean(errorCelda)}
                          value={valorActual}
                          onChange={(event) =>
                            handleCambiarNotaCelda(
                              actividadMovilActiva.id,
                              estudiante.id,
                              event.target.value,
                            )
                          }
                          onBlur={() =>
                            handleConfirmarNotaCelda(
                              actividadMovilActiva.id,
                              estudiante.id,
                            )
                          }
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              handleConfirmarNotaCelda(
                                actividadMovilActiva.id,
                                estudiante.id,
                              );
                            }
                          }}
                          placeholder="1.0 - 5.0"
                          className={`min-h-12 w-28 rounded-md border px-gutter-md font-mono text-title-md text-center tabular-nums bg-light-surface text-light-on-surface focus:border-brand-blue ${
                            errorCelda
                              ? 'border-absent-red bg-absent-red-bg text-on-absent-red-bg'
                              : 'border-light-outline-variant'
                          }`}
                        />
                      </div>
                    ) : null}

                    {errorCelda ? (
                      <p
                        role="alert"
                        className="font-label text-label-sm text-on-absent-red-bg"
                      >
                        {errorCelda}
                      </p>
                    ) : null}

                    {planilla.actividades.length > 1 ? (
                      <>
                        <button
                          type="button"
                          aria-expanded={expandido}
                          onClick={() =>
                            setEstudiantesExpandidoIds((prev) => ({
                              ...prev,
                              [estudiante.id]: !prev[estudiante.id],
                            }))
                          }
                          className="min-h-[44px] self-start font-label text-label-sm text-light-primary hover:underline"
                        >
                          {expandido
                            ? 'Ocultar detalle de actividades'
                            : 'Ver todas las notas del periodo'}
                        </button>

                        {expandido ? (
                          <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                            {planilla.actividades.map((act) => {
                              const notaTexto = obtenerValorCelda(
                                act.id,
                                estudiante.id,
                              );
                              return (
                                <div
                                  key={act.id}
                                  className="flex items-center justify-between gap-gutter-sm font-body text-body-md"
                                >
                                  <span className="text-light-on-surface-variant truncate">
                                    {act.nombre} (
                                    {formatearPorcentaje(act.porcentaje)}%)
                                  </span>
                                  <span className="font-mono text-mono-sm font-semibold text-light-on-surface tabular-nums shrink-0">
                                    {notaTexto.length > 0 ? notaTexto : '—'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        ) : null}
                      </>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Barra fija inferior para guardar notas cuando hay cambios pendientes */}
      {hayCambiosPendientes ? (
        <div
          className={`fixed bottom-14 md:bottom-0 inset-x-0 ${
            sidebarCollapsed ? 'md:left-20' : 'md:left-60'
          } z-20 bg-light-surface/95 backdrop-blur-sm border-t border-light-outline-variant px-page-margin md:px-gutter-xl py-gutter-md transition-[left] duration-state-change`}
        >
          <div className="max-w-[480px] md:max-w-5xl mx-auto flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-on-pending-amber-bg tabular-nums">
                Cambios sin guardar ({analisisBorradores.totalCambios})
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                Periodo {planilla.periodo} · Escala 1.0 a 5.0
              </span>
            </div>

            <button
              type="button"
              disabled={guardandoNotas}
              onClick={() => void handleGuardarNotas()}
              className="min-h-12 flex-1 sm:flex-initial sm:min-w-[220px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-light-primary text-light-on-primary shadow-sm hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
            >
              <AulaIcon name="check_circle" className="w-5 h-5 shrink-0" />
              <span className="font-label text-label-lg whitespace-nowrap">
                {guardandoNotas ? 'Guardando...' : 'Guardar notas'}
              </span>
            </button>
          </div>
        </div>
      ) : null}

      <ModalActividadEvaluativa
        abierto={modalAbierto}
        asignacionId={asignacionId}
        periodo={planilla.periodo}
        fechaPorDefecto={fechaOperativa}
        actividadEditar={actividadEditar}
        actividadesPeriodo={planilla.actividades}
        onCerrar={() => setModalAbierto(false)}
        onGuardada={handleActividadGuardada}
        onCrear={acciones.crearActividadEvaluativa}
        onActualizar={acciones.actualizarActividadEvaluativa}
      />
    </div>
  );
}
